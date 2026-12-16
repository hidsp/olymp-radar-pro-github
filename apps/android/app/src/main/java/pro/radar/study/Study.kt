package pro.radar.study

import android.content.Context
import androidx.datastore.preferences.preferencesDataStore
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.work.*
import androidx.compose.runtime.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import java.io.File
import java.net.URL
import java.net.URI
import javax.net.ssl.HttpsURLConnection
import org.json.JSONArray

private val Context.disk by preferencesDataStore("radar")
private val key=stringPreferencesKey("profile-v1")
fun safe(url:String)=runCatching {
    val u=URI(url)
    u.scheme=="https" && !u.host.isNullOrBlank() && u.userInfo==null && u.port==-1
}.getOrDefault(false)

fun Context.saved(row:Obj):File {
    require(validId(row.id))
    return File(filesDir,row.id+"."+if(row.getString("url").substringBefore('?').substringBefore('#').endsWith(".mp4",true))"mp4" else "pdf")
}
class Study(val app:Context,base:Obj,initial:Obj,scope:CoroutineScope){
    var db by mutableStateOf(base)
    var items by mutableStateOf(base.rows("items"))
    var byIdMap=items.associateBy{it.id}
    val byId get()=byIdMap
    val subjects=db.rows("subjects")
    val labels=subjects.associate{it.id to it.getString("label")}
    fun indexRows()=items.associate { it.id to (it.title+" "+it.optString("desc")+" "+it.optString("tags")+" "+labels[it.optString("subject")]).lowercase() }
    var index=indexRows()
    var data by mutableStateOf(initial,neverEqualPolicy())
    var current by mutableStateOf<Obj?>(null)
    var page by mutableIntStateOf(0)
    var query by mutableStateOf("")
    var sub by mutableStateOf("")
    var timer by mutableIntStateOf(0)
    var download by mutableStateOf("")
    var revision by mutableIntStateOf(0)
    var notice by mutableStateOf("")
    var showQR by mutableStateOf("")
    val disk=MutableStateFlow(initial.toString())
    init {
        updateCatalog(app,false)
        updateCatalog(app,true)
        scope.launch{
            WorkManager.getInstance(app).getWorkInfosByTagFlow("catalog").collect{states->
                if(states.any{it.state==WorkInfo.State.SUCCEEDED || it.state==WorkInfo.State.ENQUEUED}){
                    val candidate=withContext(Dispatchers.IO){app.catalog()}
                    if(candidate.toString()!=db.toString()){
                        db=candidate;items=db.rows("items");byIdMap=items.associateBy{it.id};index=indexRows();revision++
                    }
                }
            }
        }
        scope.launch {
            disk.collect { raw ->
                try { app.disk.edit{it[key]=raw} } catch(e:java.io.IOException){ notice="Память заполнена. Экспортируй профиль." }
            }
        }
        scope.launch {
            WorkManager.getInstance(app).getWorkInfosByTagFlow("lessons").collect { list ->
                val busy=list.filter{!it.state.isFinished}
                download=if(busy.isEmpty()) "" else "↓ "+busy.size+" · "+busy.first().progress.getInt("pct",0)+"%"
                revision++
            }
        }
    }
    fun save(){data=data; disk.value=data.toString()}
    fun open(m:Obj){
        current=m
        data.section("visits").put(m.id,now()); data.lesson(m.id); save()
    }
    fun available(m:Obj):Boolean { revision; return app.saved(m).exists() }
    fun queue(m:Obj) {
        if(!m.optBoolean("download")||m.optString("license").isBlank()) return
        val remote=!m.getString("url").startsWith("/lessons/")
        val net=if(!remote)NetworkType.NOT_REQUIRED else if(data.section("prefs").optBoolean("wifi"))NetworkType.UNMETERED else NetworkType.CONNECTED
        val req=OneTimeWorkRequestBuilder<Download>().setInputData(workDataOf("id" to m.id))
            .setConstraints(Constraints.Builder().setRequiredNetworkType(net).build()).addTag("lessons").build()
        WorkManager.getInstance(app).enqueueUniqueWork("lesson-"+m.id,ExistingWorkPolicy.KEEP,req)
    }
}
suspend fun load(app:Context,scope:CoroutineScope)=withContext(Dispatchers.IO){
    val raw=app.disk.data.first()[key]
    Study(app,app.catalog(),if(raw==null)profile() else profile(raw),scope)
}
class Download(ctx:Context,p:WorkerParameters):CoroutineWorker(ctx,p) {
    override suspend fun doWork():Result=withContext(Dispatchers.IO){
        val app=applicationContext
        val m=app.catalog().rows("items").find{it.id==inputData.getString("id")} ?: return@withContext Result.failure()
        val url=m.getString("url")
        if(!m.optBoolean("download")||m.optString("license").isBlank()) return@withContext Result.failure()
        val dest=app.saved(m)
        val part=File(dest.path+".part")
        var conn:HttpsURLConnection?=null
        try {
            val local=url.matches(Regex("/lessons/[a-z0-9-]+[.](pdf|mp4)"))
            if(!local){
                require(safe(url))
                conn=URL(url).openConnection() as HttpsURLConnection
                conn.apply { connectTimeout=12000; readTimeout=20000; instanceFollowRedirects=false }
                if(part.length()>0) conn.setRequestProperty("Range","bytes="+part.length()+"-")
                if(conn.responseCode !in listOf(200,206)){part.delete(); error("HTTP")}
            }
            val append=conn?.responseCode==206
            val expected=if(local)0L else (conn?.contentLengthLong ?: -1L)+(if(append)part.length() else 0L)
            val input=conn?.inputStream ?: app.assets.open(url.drop(1))
            input.use { src -> java.io.FileOutputStream(part,append).use{ out ->
                val buf=ByteArray(65536)
                var last=-1
                while(true){
                    ensureActive()
                    val n=src.read(buf)
                    if(n<0)break
                    out.write(buf,0,n)
                    val pct=if(expected>0)(100*part.length()/expected).toInt() else 0
                    if(pct>=last+2){ setProgress(workDataOf("pct" to pct)); last=pct }
                }
            }}
            require(part.length()>0 && (expected<=0 || expected==part.length()))
            check(part.renameTo(dest))
            Result.success()
        }catch(e:CancellationException){throw e}
        catch(e:Exception){if(runAttemptCount<3)Result.retry() else Result.failure()}
        finally{conn?.disconnect()}
    }
}
fun ask(prompt:String,rows:List<Obj>,token:String):String {
    val payload=Obj().put("model","gpt-4.1-mini").put("messages",JSONArray().put(Obj()
        .put("role","user").put("content","Объясни по-русски и укажи номера источников в списке. "+prompt+"\n"+
            rows.mapIndexed{i,m->"${i+1}. ${m.title}: ${m.optString("desc")}"}.joinToString("\n"))))
    val c=URL("https://api.openai.com/v1/chat/completions").openConnection() as HttpsURLConnection
    try {
        c.apply { instanceFollowRedirects=false; connectTimeout=8000;readTimeout=20000;requestMethod="POST";doOutput=true
            setRequestProperty("Authorization","Bearer "+token);setRequestProperty("Content-Type","application/json") }
        c.outputStream.use{it.write(payload.toString().toByteArray())}
        return Obj(c.inputStream.bufferedReader().use{it.readText()}).rows("choices").first().getJSONObject("message").getString("content")
    }finally{c.disconnect()}
}
