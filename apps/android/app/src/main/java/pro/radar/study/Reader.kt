package pro.radar.study

import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import androidx.compose.runtime.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.*
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import kotlinx.coroutines.*
import java.io.File

@Composable fun Reader(s:Study,m:Obj){
    val clips=remember(m){runCatching{
        m.rows("clips").take(120).filter{it.optString("video").matches(Regex("[a-zA-Z0-9_-]{11}"))&&it.optString("label").isNotBlank()}
    }.getOrDefault(emptyList())}
    if(clips.isEmpty()){Lesson(s,m);return}
    val history=s.data.section("lessons")
    fun clipId(i:Int)=m.id+":"+clips[i].getString("video")
    var current by remember(m){mutableIntStateOf(clips.indices.maxByOrNull{history.optJSONObject(clipId(it))?.optString("updatedAt")?:""}?:0)}
    var expanded by remember{mutableStateOf(false)}
    Text(m.title,style=MaterialTheme.typography.headlineSmall)
    val completed=clips.indices.count{history.optJSONObject(clipId(it))?.optBoolean("done")==true}
    Text("$completed из ${clips.size} пройдено")
    LinearProgressIndicator(progress={completed.toFloat()/clips.size},modifier=Modifier.fillMaxWidth())
    Strip{
        Option("Оглавление"){expanded=!expanded}
        if(current>0)Option("Назад"){current--}
        if(current+1<clips.size)Option("Дальше"){current++}
        Option("Сайт MIT"){openUrl(s,m.getString("url"))}
    }
    if(expanded)clips.forEachIndexed{i,c->
        TextButton(onClick={current=i;expanded=false}){Text((if(history.optJSONObject(clipId(i))?.optBoolean("done")==true)"✓ " else "")+c.getString("label"))}
    }
    key(current){
        val row=remember(m,current){Obj(m.toString()).apply{
            remove("clips")
            put("id",clipId(current));put("title",clips[current].getString("label"));put("desc","MIT OpenCourseWare")
            put("url","https://www.youtube.com/watch?v="+clips[current].getString("video"))
            put("download",false)
        }}
        Lesson(s,row)
    }
}
@Composable private fun Lesson(s:Study,m:Obj){
    val l=s.data.lesson(m.id)
    var pos by remember { mutableDoubleStateOf(l.getDouble("position")) }
    var notes by remember {mutableStateOf(l.getString("note"))}
    val ready=s.available(m)
    val file=s.app.saved(m)
    val url=m.getString("url")
    val bundled=url.startsWith("/lessons/")
    fun sync(){
        l.put("position",pos).put("note",notes).put("updatedAt",now());s.save()
    }
    var seek by remember{mutableStateOf<Double?>(null)}
    Text(m.title,style=MaterialTheme.typography.headlineMedium)
    Text(m.optString("desc"))
    Season(s,m)
    val canonical=mediaLink(url)
    val pdf=url.substringBefore('?').substringBefore('#').endsWith(".pdf",true)
    val ephemeral=remember{File(s.app.cacheDir,m.id+"-view.pdf")}
    var temp by remember{mutableStateOf(false)}
    if(pdf && !bundled && !ready){
        LaunchedEffect(url){
            runCatching {withContext(Dispatchers.IO){remotePdf(url,ephemeral)}}.onSuccess{temp=true}
              .onFailure{if(it !is CancellationException)s.notice="PDF недоступен. Проверь источник."}
        }
        DisposableEffect(Unit){onDispose{ephemeral.delete()}}
    }
    if(file.extension=="mp4") {
        val player=remember{ExoPlayer.Builder(s.app).build().apply{
            setMediaItem(MediaItem.fromUri(if(ready)file.toURI().toString() else if(bundled)"asset:///"+url.drop(1) else url))
            seekTo((pos*1000).toLong());prepare()
        }}
        AndroidView(factory={PlayerView(it).apply{this.player=player}},modifier=Modifier.fillMaxWidth().aspectRatio(1.7f))
        LaunchedEffect(seek){seek?.let{player.seekTo((it*1000).toLong());pos=it;seek=null}}
        LaunchedEffect(player){while(true){
            delay(1000)
            if(player.isPlaying){pos=player.currentPosition/1000.0;sync()}
            if(player.playbackState==Player.STATE_ENDED){
                l.put("done",true);sync()
                s.items.dropWhile{it.id!=m.id}.drop(1).firstOrNull{it.optString("subject")==m.optString("subject") && it.optString("url").endsWith(".mp4")}?.let{s.open(it)}
                break
            }
        }}
        DisposableEffect(player){onDispose{pos=player.currentPosition.coerceAtLeast(0)/1000.0;sync();player.release()}}
        Strip { listOf(.75f,1f,1.25f,1.5f,2f,2.5f).forEach{v->Option("×"+v){player.setPlaybackSpeed(v)}} }
    } else if(pdf && (ready||bundled||temp)){
        var image by remember{mutableStateOf<Bitmap?>(null)}
        var count by remember{mutableIntStateOf(1)}
        LaunchedEffect(seek){ seek?.let{pos=it;seek=null} }
        LaunchedEffect(pos){
            runCatching{withContext(Dispatchers.IO){
                val src=if(ready)file else if(temp)ephemeral else File(s.app.cacheDir,m.id+".pdf").also{f->
                    s.app.assets.open(url.drop(1)).use{input->f.outputStream().use{input.copyTo(it)}}
                }
                PdfRenderer(ParcelFileDescriptor.open(src,ParcelFileDescriptor.MODE_READ_ONLY)).use { doc->
                    val n=pos.toInt().coerceIn(1,doc.pageCount)
                    doc.openPage(n-1).use { page->
                        val bitmap=Bitmap.createBitmap(1200,(1200L*page.height/page.width).toInt().coerceIn(1,3000),Bitmap.Config.ARGB_8888)
                        bitmap.eraseColor(android.graphics.Color.WHITE)
                        page.render(bitmap,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        Triple(bitmap,doc.pageCount,n)
                    }
                }
            }}.onSuccess { image=it.first;count=it.second;pos=it.third.toDouble();sync() }
              .onFailure{if(it !is CancellationException)s.notice="Не удалось открыть PDF"}
        }
        image?.let{ Image(it.asImageBitmap(),"Страница",Modifier.fillMaxWidth()) }
        Strip { Option("Назад"){if(pos>1)pos--};Text("${pos.toInt()} / $count");Option("Дальше"){if(pos<count)pos++} }
    } else if(canonical!=null && !pdf && !canonical.substringBefore('?').endsWith(".mp4",true)) {
        key(seek){Embedded(canonical,seek?:pos){v->if(kotlin.math.abs(pos-v)>0.25){pos=v;sync()}}}
    }
    if(!bundled && canonical==null && safe(url) && m.optString("formats").contains("courses"))key(url){CoursePage(url)}
    Strip {

        if(safe(url)) Option("Перейти к источнику"){openUrl(s,url)}
        if(ready)Option("Удалить копию"){file.delete();s.revision++}
        else if(m.optBoolean("download"))Option("Сохранить"){s.queue(m)}
        Option(if(s.data.section("track").has(m.id))"Из трека" else "В трек"){s.data.bookmark(m.id);s.save()}
        Option(if(l.getBoolean("done"))"Пройдено ✓" else "Завершить"){l.put("done",!l.getBoolean("done"));sync()}
    }
    Text(m.optString("license","Права у источника")+" · "+m.optString("checkedAt","Дата не указана"))
    Field(notes,"Личный конспект"){notes=it.take(100000);sync()}
    val a=l.getJSONArray("marks")
    Strip {
        Option("+ Закладка"){if(a.length()<500){a.put(pos);sync()}}
        repeat(a.length()){i->Option("%.2f".format(a.getDouble(i))){seek=a.getDouble(i)}}
    }
    Text("По этой теме",style=MaterialTheme.typography.titleLarge)
    s.items.filter{it.optString("subject")==m.optString("subject")&&it.id!=m.id}.take(4).forEach{Tile(s,it)}
}
