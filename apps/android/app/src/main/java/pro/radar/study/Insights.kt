package pro.radar.study

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import androidx.core.app.NotificationCompat
import androidx.work.*
import java.time.*
import java.time.temporal.ChronoUnit
import java.util.concurrent.TimeUnit
import kotlin.math.roundToInt

@Composable fun Lab(){
    var enabled by remember{mutableStateOf(false)}
    var geometry by remember{mutableStateOf(false)}
    var quantity by remember{mutableFloatStateOf(40f)}
    Option(if(enabled)"Скрыть график" else "Графики и геометрия"){enabled=!enabled}
    if(!enabled)return
    Strip{
        FilterChip(!geometry,{geometry=false},{Text("Прибыль")})
        FilterChip(geometry,{geometry=true},{Text("Площадь")})
    }
    val line=MaterialTheme.colorScheme.primary
    val accent=MaterialTheme.colorScheme.tertiary
    val grid=MaterialTheme.colorScheme.outlineVariant
    val q=quantity.roundToInt()
    Canvas(Modifier.fillMaxWidth().height(192.dp)){
        val h=size.height-20f
        val w=size.width-24f
        val dx=12f
        repeat(5){i->drawLine(grid,Offset(dx,h-i*h/5),Offset(w+dx,h-i*h/5),2f)}
        if(geometry){
            val a=w*(q+10)/90
            val triangle=Path().apply{moveTo(dx,h);lineTo(dx,h*.15f);lineTo(dx+a,h);close()}
            drawPath(triangle,line.copy(alpha=.18f))
            drawPath(triangle,line,style=Stroke(5f))
            drawCircle(accent,9f,Offset(dx+a,h))
        }else{
            fun point(x:Int)=Offset(dx+w*x/80,h-(80*x-x*x)*h/1720f)
            val curve=Path().apply{moveTo(dx,h);for(i in 1..80){val v=point(i);lineTo(v.x,v.y)}}
            drawPath(curve,line,style=Stroke(5f))
            drawLine(accent,point(q),Offset(point(q).x,h),3f)
            drawCircle(accent,10f,point(q))
        }
    }
    Text(if(geometry)"a = ${q+10}   b = 50   S = ${(q+10)*25}" else "Q = $q   ·   π = 80Q − Q² − 100 = ${80*q-q*q-100}")
    Slider(quantity,{quantity=it},valueRange=0f..80f,steps=79)
    Text(if(geometry)"Площадь равна половине произведения катетов." else "Найди объём выпуска, при котором прибыль наибольшая.")
}
@Composable fun ActivityMap(s:Study){
    val p=s.data
    val mins=p.section("minutes")
    val today=LocalDate.now()
    val color=MaterialTheme.colorScheme.primary
    val dim=MaterialTheme.colorScheme.surfaceVariant
    Text("Последние 6 недель",style=MaterialTheme.typography.titleMedium)
    val values=(41 downTo 0).map{mins.optInt(today.minusDays(it.toLong()).toString())}
    Canvas(Modifier.fillMaxWidth().height(103.dp)){
        val width=size.width/14
        val height=size.height/3
        values.forEachIndexed{i,total->
            drawRoundRect(if(total==0)dim else color.copy(alpha=(.32f+total/90f).coerceAtMost(1f)),
                Offset(i%14*width,i/14*height),Size(width-6f,height-6f))
        }
    }
    Text("Сегодня · ${values.last()} мин    /    за 42 дня · ${values.sum()} мин")
    val visits=p.section("visits").keysList().mapNotNull{s.byId[it]}.groupBy{it.optString("subject")}
    visits.entries.sortedByDescending{it.value.size}.take(5).forEach{(sub,list)->
        val done=list.count{p.section("lessons").optJSONObject(it.id)?.optBoolean("done")==true}
        Text("${s.labels[sub]} · завершено $done из ${list.size}")
    }
}
@Composable fun Reminder(s:Study,m:Obj,date:LocalDate){
    val id=m.id
    val app=s.app
    val jobs=WorkManager.getInstance(app)
    val name="deadline-"+id
    val list by jobs.getWorkInfosForUniqueWorkFlow(name).collectAsState(initial=emptyList())
    val planned=list.any{!it.state.isFinished}
    fun schedule(){
        val at=date.minusDays(1).atTime(17,0).atZone(ZoneId.systemDefault())
        val delay=Duration.between(Instant.now(),at.toInstant()).toMillis().coerceAtLeast(15000)
        val work=OneTimeWorkRequestBuilder<DueWorker>().setInputData(workDataOf("id" to id))
            .setInitialDelay(delay,TimeUnit.MILLISECONDS).build()
        jobs.enqueueUniqueWork(name,ExistingWorkPolicy.REPLACE,work)
        s.notice="Напоминание запланировано"
    }
    val ask=rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()){ok->
        if(ok)schedule() else s.notice="Уведомления отключены в системе"
    }
    if(!date.isBefore(LocalDate.now()))Option(if(planned)"Отменить уведомление" else "Напомнить за день"){
        if(planned)jobs.cancelUniqueWork(name)
        else if(Build.VERSION.SDK_INT>=33 && app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
            ask.launch(Manifest.permission.POST_NOTIFICATIONS)
        else schedule()
    }
}
class DueWorker(ctx:Context,p:WorkerParameters):Worker(ctx,p){
    override fun doWork():Result{
        val app=applicationContext
        if(Build.VERSION.SDK_INT>=33 && app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return Result.success()
        val m=app.catalog().rows("items").find{it.id==inputData.getString("id")}?:return Result.failure()
        val d=LocalDate.parse(m.getString("deadline"))
        if(d.isBefore(LocalDate.now()))return Result.success()
        val manager=app.getSystemService(NotificationManager::class.java)?:return Result.failure()
        manager.createNotificationChannel(NotificationChannel("season","Сроки олимпиад",NotificationManager.IMPORTANCE_DEFAULT))
        val intent=Intent(app,MainActivity::class.java).putExtra("reminder",m.id)
        val pi=PendingIntent.getActivity(app,m.id.hashCode(),intent,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val msg=NotificationCompat.Builder(app,"season").setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(m.title).setContentText("Срок $d. Проверь условия у организатора.")
            .setAutoCancel(true).setContentIntent(pi).build()
        manager.notify(m.id.hashCode(),msg)
        return Result.success()
    }
}
fun forecast(p:Obj):List<LocalDate>{
    val start=LocalDate.parse(p.optString("start",LocalDate.now().toString()))
    val end=p.optString("deadline").takeIf{it.isNotBlank()}?.let{LocalDate.parse(it)}
    val off=p.optJSONArray("daysOff")
    val skip=(0 until (off?.length()?:0)).map{off!!.getInt(it)}.toSet()
    require(skip.size<7)
    val done=p.optJSONArray("completed")
    val completed=(0 until (done?.length()?:0)).map{done!!.getInt(it)}.toSet()
    val n=p.getJSONArray("tasks").length()
    var cursor=LocalDate.now()
    val gap=if(end==null)7L else (ChronoUnit.DAYS.between(cursor,end)/maxOf(1,n-completed.size-1)).coerceIn(1,7)
    return List(n){i->
        if(i in completed)start.plusWeeks(i.toLong()) else{
            var date=maxOf(cursor,start.plusDays(gap*i))
            while(date.dayOfWeek.value%7 in skip) date=date.plusDays(1)
            cursor=date.plusDays(1)
            date
        }
    }
}

@android.annotation.SuppressLint("SetJavaScriptEnabled")
@Composable fun Scratchpad(){
    var show by remember{mutableStateOf(false)}
    Option(if(show)"Скрыть код" else "Python и JavaScript"){show=!show}
    if(!show)return
    Text("Pyodide и QuickJS · локальное выполнение")
    androidx.compose.ui.viewinterop.AndroidView(
        modifier=Modifier.fillMaxWidth().height(365.dp),
        factory={ctx->android.webkit.WebView(ctx).apply{
            settings.javaScriptEnabled=true
            settings.allowContentAccess=false
            settings.allowFileAccess=false
            settings.domStorageEnabled=false
            webViewClient=object:android.webkit.WebViewClient(){
                override fun shouldOverrideUrlLoading(v:android.webkit.WebView,r:android.webkit.WebResourceRequest)=true
                override fun shouldInterceptRequest(v:android.webkit.WebView,r:android.webkit.WebResourceRequest):android.webkit.WebResourceResponse {
                    val u=r.url
                    val path=u.path.orEmpty().removePrefix("/")
                    val type=when(path.substringAfterLast(".")){
                        "html"->"text/html"
                        "js"->"text/javascript"
                        "wasm"->"application/wasm"
                        else->"application/octet-stream"
                    }
                    val src=if(u.scheme=="https" && u.host=="appassets.androidplatform.net" &&
                        path.matches(Regex("(index[.]html|(?:assets|python)/[a-zA-Z0-9._-]+)"))){
                        runCatching{ctx.assets.open("lab/"+path)}.getOrNull()
                    }else null
                    return android.webkit.WebResourceResponse(type,if(type=="application/wasm")null else "UTF-8",src)
                }
            }
            loadUrl("https://appassets.androidplatform.net/index.html")
        }}
    )
}
