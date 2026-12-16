package pro.radar.study

import android.annotation.SuppressLint
import android.net.Uri
import android.webkit.*
import androidx.compose.runtime.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.*
import java.security.MessageDigest
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import java.io.File

fun mediaLink(value:String):String? {
    if(!safe(value))return null
    val u=Uri.parse(value)
    val host=u.host?.lowercase()?.removePrefix("www.") ?:return null
    val path=u.path?:""
    when(host){
        "youtube.com","youtu.be","m.youtube.com","youtube-nocookie.com"->{
            val list=u.getQueryParameter("list")
            if(path in listOf("/playlist","/embed/videoseries") && list!=null && list.matches(Regex("[a-zA-Z0-9_-]{10,100}")))return "https://www.youtube-nocookie.com/embed/videoseries?enablejsapi=1&list=$list"
            val id=when{
                host=="youtu.be" -> path.drop(1)
                path=="/watch"->u.getQueryParameter("v")
                else -> Regex("/(?:embed|shorts|live)/([a-zA-Z0-9_-]+)").matchEntire(path)?.groupValues?.get(1)
            }?:return null
            return if(id.matches(Regex("[a-zA-Z0-9_-]{11}")))"https://www.youtube-nocookie.com/embed/$id?enablejsapi=1" else null
        }
        "vk.com","m.vk.com","vkvideo.ru"->{
            val match=Regex("/video(-?[0-9]+)_([0-9]+)/?").matchEntire(path)
            if(match==null&&path!="/video_ext.php")return null
            val oid=match?.groupValues?.get(1)?:u.getQueryParameter("oid")?:return null
            val id=match?.groupValues?.get(2)?:u.getQueryParameter("id")?:return null
            if(!oid.matches(Regex("-?[0-9]+"))||!id.matches(Regex("[0-9]+")))return null
            val hash=u.getQueryParameter("hash")?.takeIf{it.matches(Regex("[0-9A-Za-z_]+"))}
            return "https://vkvideo.ru/video_ext.php?oid=$oid&id=$id&js_api=1"+(if(hash!=null)"&hash=$hash" else "")
        }
        "rutube.ru"->{
            val id=Regex("/(?:video|play/embed|shorts)/([0-9a-fA-F]{32})/?").matchEntire(path)?.groupValues?.get(1)?:return null
            return "https://rutube.ru/play/embed/$id"
        }
    }
    return value.takeIf{path.lowercase().endsWith(".mp4")||path.lowercase().endsWith(".pdf")}
}
fun personal(raw:String):Obj? {
    val url=mediaLink(raw)?:return null
    val hash=MessageDigest.getInstance("SHA-256").digest(url.toByteArray()).joinToString(""){"%02x".format(it)}
    return Obj().put("id","personal-"+hash).put("url",url).put("subject","open").put("title","Мой материал")
}
@SuppressLint("SetJavaScriptEnabled")
@Composable fun Embedded(url:String,position:Double,onTick:(Double)->Unit){
    val origin="https://"+Uri.parse(url).host
    val start=remember(url){position.coerceIn(0.0,1e8).toInt()}
    val src=when{
        url.contains("youtube-nocookie.com/")->url+"&start="+start
        url.contains("vkvideo.ru/")->url+"&t="+start+"s"
        else ->url
    }
    var view by remember{mutableStateOf<WebView?>(null)}
    AndroidView(factory={ctx->WebView(ctx).apply{
        settings.javaScriptEnabled=true
        settings.allowContentAccess=false
        settings.allowFileAccess=false
        settings.domStorageEnabled=true
        webViewClient=object:WebViewClient(){
            override fun shouldOverrideUrlLoading(v:WebView,r:WebResourceRequest)=r.isForMainFrame
        }
        val html="""<style>body{margin:0}iframe{width:100%;height:100%;border:0}</style>
          <iframe sandbox="allow-scripts allow-same-origin allow-presentation" allow="encrypted-media; fullscreen" src="$src"></iframe>
          <script>
          const f=document.querySelector('iframe'), send=x=>f.contentWindow.postMessage(JSON.stringify(x),'$origin');
          f.onload=()=>send({event:'listening',id:1});
          window.seconds=$start;
          addEventListener('message',e=>{
            if(e.origin!=='$origin'||e.source!==f.contentWindow)return;
            try{
              const x=typeof e.data==='string'?JSON.parse(e.data):e.data;
              if(x.type==='player:ready')send({type:'player:setCurrentTime',data:{time:$start}});
              const t=x.info?.currentTime??x.currentTime??x.data?.time;
              if(Number.isFinite(t)&&t>=0)window.seconds=t;
            }catch{}
          });
          </script>"""
        loadDataWithBaseURL("https://appassets.androidplatform.net/",html,"text/html","UTF-8",null)
        view=this
    }},modifier=Modifier.fillMaxWidth().aspectRatio(1.7f))
    LaunchedEffect(view){while(true){
        delay(1200)
        view?.evaluateJavascript("window.seconds"){raw->raw?.toDoubleOrNull()?.takeIf{it.isFinite()&&it>=0}?.let(onTick)}
    }}
    DisposableEffect(Unit){onDispose{view?.destroy()}}
    Text("Возврат к позиции зависит от видеосервиса.")
}
fun remotePdf(url:String,file:File){
    require(safe(url))
    val c=URL(url).openConnection() as HttpsURLConnection
    try {
        c.instanceFollowRedirects=false;c.connectTimeout=10000;c.readTimeout=16000
        require(c.responseCode==200)
        c.inputStream.use{src->file.outputStream().use{out->
            val buf=ByteArray(32768)
            var total=0
            while(true){val n=src.read(buf);if(n<0)break;total+=n;require(total<80000000);out.write(buf,0,n)}
        }}
    } finally {c.disconnect()}
}

@SuppressLint("SetJavaScriptEnabled")
@Composable fun CoursePage(url:String){
    var visible by remember(url){mutableStateOf(false)}
    val host=Uri.parse(url).host
    var web by remember(url){mutableStateOf<WebView?>(null)}
    Option(if(visible)"Закрыть курс" else "Посмотреть курс здесь"){visible=!visible}
    if(!visible)return
    Text("Источник · $host. Для входа и перехода на другие сайты откройте оригинал.")
    AndroidView(factory={ctx->WebView(ctx).apply{
        settings.javaScriptEnabled=true
        settings.allowContentAccess=false
        settings.allowFileAccess=false
        settings.domStorageEnabled=true
        settings.mixedContentMode=WebSettings.MIXED_CONTENT_NEVER_ALLOW
        CookieManager.getInstance().setAcceptThirdPartyCookies(this,false)
        webViewClient=object:WebViewClient(){
            override fun shouldOverrideUrlLoading(v:WebView,r:WebResourceRequest)=
                r.isForMainFrame && (r.url.host!=host||!safe(r.url.toString()))
        }
        loadUrl(url)
        web=this
    }},modifier=Modifier.fillMaxWidth().aspectRatio(0.7f))
    Option("Назад по курсу"){web?.let{if(it.canGoBack())it.goBack() else visible=false}}
    DisposableEffect(url){onDispose{web?.stopLoading();web?.destroy();web=null}}
}
