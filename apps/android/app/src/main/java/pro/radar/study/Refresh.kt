package pro.radar.study

import android.content.Context
import androidx.work.*
import java.io.File
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import java.util.concurrent.TimeUnit
import java.net.HttpURLConnection
import org.json.JSONArray

private const val remote="https://raw.githubusercontent.com/hidsp/olymp-radar-pro-github/catalog-data/learning.json"
private fun Context.file()=File(filesDir,"catalog-v1.json")
fun Context.catalog():Obj = runCatching{Obj(file().readText())}.getOrElse{bundled()}
fun Context.bundled()=Obj(assets.open("learning.json").bufferedReader().use{it.readText()})
class CatalogUpdate(ctx:Context,p:WorkerParameters):Worker(ctx,p){
    override fun doWork():Result {
        val ctx=applicationContext
        val net=URL(remote).openConnection() as HttpsURLConnection
        return try{
            net.connectTimeout=6000;net.readTimeout=16000;net.instanceFollowRedirects=false
            require(net.responseCode==200)
            val raw=net.inputStream.bufferedReader().use{it.readText()}
            require(raw.length<6000000)
            val next=Obj(raw)
            val local=ctx.bundled()
            val old=local.rows("items").associateBy{it.id}
            val subjects=local.rows("subjects").map{it.id}.toSet()
            val rows=next.rows("items")
            require(rows.size>=300 && rows.size==next.getJSONObject("meta").getInt("total"))
            require(rows.map{it.id}.toSet().size==rows.size)
            for(m in rows){
                val url=m.getString("url")
                require(validId(m.id)&&m.title.isNotBlank()&&m.getString("subject") in subjects)
                require(safe(url)||old[m.id]?.optString("url")==url)
                if(old[m.id]?.optString("url")!=url)m.put("download",false)
                m.getJSONArray("formats")
                if(m.has("deadline"))java.time.LocalDate.parse(m.getString("deadline"))
            }
            local.put("items",next.getJSONArray("items")).put("meta",next.getJSONObject("meta")).put("archives",next.getJSONObject("archives"))
            val tmp=File(ctx.filesDir,"catalog.tmp")
            tmp.writeText(local.toString())
            check(tmp.renameTo(ctx.file()))
            Result.success()
        }catch(e:Exception){if(runAttemptCount<2)Result.retry() else Result.failure()}
        finally{net.disconnect()}
    }
}
fun updateCatalog(ctx:Context,once:Boolean){
    val jobs=WorkManager.getInstance(ctx)
    val net=Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
    if(once) jobs.enqueueUniqueWork("fresh",ExistingWorkPolicy.KEEP,
        OneTimeWorkRequestBuilder<CatalogUpdate>().setConstraints(net).addTag("catalog").build())
    else jobs.enqueueUniquePeriodicWork("radar-catalog",ExistingPeriodicWorkPolicy.KEEP,
        PeriodicWorkRequestBuilder<CatalogUpdate>(6,TimeUnit.HOURS).setConstraints(net).addTag("catalog").build())
}
fun ollama(prompt:String,rows:List<Obj>):String{
    fun local(path:String,body:Obj?=null):Obj{
        val conn=URL("http://127.0.0.1:11434/api/"+path).openConnection() as HttpURLConnection
        try{
            conn.instanceFollowRedirects=false;conn.connectTimeout=2000;conn.readTimeout=60000
            if(body!=null){
                conn.doOutput=true;conn.setRequestProperty("Content-Type","application/json")
                conn.outputStream.use{it.write(body.toString().toByteArray())}
            }
            return Obj(conn.inputStream.bufferedReader().use{it.readText()})
        }finally{conn.disconnect()}
    }
    val model=local("tags").rows("models").filterNot{it.getString("name").contains(Regex("embed|rerank",RegexOption.IGNORE_CASE))}
        .minByOrNull{it.optLong("size",Long.MAX_VALUE)}?.getString("name")?:error("no model")
    val context=rows.joinToString("\n"){it.title+" — "+it.optString("desc")}
    return model+" · "+local("generate",Obj().put("model",model).put("stream",false)
        .put("prompt","Объясни по-русски: "+prompt+"\nИсточники:\n"+context)).getString("response")
}
