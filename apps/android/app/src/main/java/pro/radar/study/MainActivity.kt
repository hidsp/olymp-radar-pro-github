package pro.radar.study

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.compose.*
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts.CreateDocument
import androidx.activity.result.contract.ActivityResultContracts.OpenDocument
import androidx.fragment.app.FragmentActivity
import androidx.compose.runtime.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.*
import androidx.compose.ui.*
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.*
import androidx.compose.ui.text.input.*
import androidx.compose.ui.unit.*
import kotlinx.coroutines.*
import java.time.LocalDate

class MainActivity:FragmentActivity(){
    private var locked by mutableStateOf(false)
    private val gate by lazy{Gate(this)}
    override fun onStop(){super.onStop();if(gate.enabled && !isChangingConfigurations)locked=true}
    override fun onCreate(savedInstanceState:Bundle?){
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        locked=gate.enabled
        setContent{
            val scope=rememberCoroutineScope()
            var state by remember { mutableStateOf<Study?>(null) }
            var fail by remember{mutableStateOf(false)}
            LaunchedEffect(Unit){
                runCatching{load(applicationContext,scope)}.onSuccess{study->state=study;intent.getStringExtra("reminder")?.let{study.byId[it]}?.let{study.open(it)}}.onFailure{fail=true}
            }
            val dark=state?.data?.optString("theme")=="dark"
            val scheme=if(android.os.Build.VERSION.SDK_INT>=31){
                if(dark)dynamicDarkColorScheme(this) else dynamicLightColorScheme(this)
            }else if(dark)darkColorScheme() else lightColorScheme(primary=Color(0xff3f46a6),secondaryContainer=Color(0xffb4f1d9))
            MaterialTheme(colorScheme=scheme){
                Surface(Modifier.fillMaxSize()){
                    Box(Modifier.safeDrawingPadding().imePadding(),contentAlignment=Alignment.Center){
                        val s=state
                        when{
                            locked -> Unlock(gate){locked=false}
                            fail -> Text("Локальная база не открылась. Данные не перезаписаны.")
                            s==null -> CircularProgressIndicator()
                            else -> {
                                val d=LocalDensity.current
                                val scale=s.data.section("prefs").getInt("size")/100f
                                CompositionLocalProvider(LocalDensity provides Density(d.density,d.fontScale*scale)){Home(s,gate)}
                            }
                        }
                    }
                }
            }
        }
    }
}
@Composable fun Unlock(gate:Gate,open:()->Unit){
    var pin by remember{mutableStateOf("")}
    var err by remember{mutableStateOf(false)}
    val scope=rememberCoroutineScope()
    LaunchedEffect(Unit){gate.prompt(open)}
    Column(Modifier.padding(28.dp),verticalArrangement=Arrangement.spacedBy(16.dp)){
        Text("Твой радар",style=MaterialTheme.typography.displaySmall)
        Secret(pin,"Резервный PIN"){pin=it.filter(Char::isDigit).take(12)}
        if(err)Text("Проверь PIN. После пяти ошибок подожди 30 секунд.")
        Option("Войти"){scope.launch{if(withContext(Dispatchers.Default){gate.verify(pin)})open() else err=true}}
        Option("Биометрия"){gate.prompt(open)}
    }
}
fun openUrl(s:Study,url:String){
    if(safe(url))runCatching{s.app.startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))}
        .onFailure{s.notice="Не найден браузер"}
}
@Composable fun Field(value:String,label:String,onValue:(String)->Unit){
    OutlinedTextField(value,onValue,Modifier.fillMaxWidth(),label={Text(label)},shape=RoundedCornerShape(18.dp))
}
@Composable fun Secret(value:String,label:String,onValue:(String)->Unit){
    OutlinedTextField(value,onValue,Modifier.fillMaxWidth(),label={Text(label)},singleLine=true,
        visualTransformation=PasswordVisualTransformation(),shape=RoundedCornerShape(18.dp))
}
@Composable fun Strip(body:@Composable RowScope.()->Unit){
    Row(Modifier.horizontalScroll(rememberScrollState()),horizontalArrangement=Arrangement.spacedBy(8.dp),verticalAlignment=Alignment.CenterVertically,content=body)
}
@Composable fun Option(label:String,action:()->Unit){FilledTonalButton(onClick=action){Text(label)}}
@Composable fun Tile(s:Study,m:Obj){
    val done=s.data.section("lessons").optJSONObject(m.id)?.optBoolean("done")==true
    val offline=s.available(m)||m.optString("url").startsWith("/lessons/")
    Card(onClick={s.open(m)},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(24.dp)){
        Column(Modifier.padding(18.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
            Text((s.labels[m.optString("subject")]?:"")+"   ·   "+(if(offline)"Офлайн" else "В сети")+(if(done)"    ✓" else ""),
                style=MaterialTheme.typography.labelLarge,color=MaterialTheme.colorScheme.primary)
            Text(m.title,style=MaterialTheme.typography.titleLarge)
            Text(m.optString("org"),style=MaterialTheme.typography.bodyMedium)
        }
    }
}
@Composable fun Home(s:Study,gate:Gate){
    val sections=listOf("Обзор","Задачи","План","Тьютор","Профиль")
    val icons=listOf(Icons.Default.Search,Icons.Default.Edit,Icons.Default.DateRange,Icons.AutoMirrored.Filled.Send,Icons.Default.Person)
    val last=s.data.section("visits").let{v->v.keysList().maxByOrNull{v.optString(it)}?.let{s.byId[it]}}
    val m=s.current
    BackHandler(m!=null||s.page!=0){if(m!=null)s.current=null else s.page=0}
    LaunchedEffect(s.timer>0){
        while(s.timer>0){
            delay(1000)
            if(s.timer>0){s.timer--;if(s.timer%60==0){
                val mins=s.data.section("minutes");val day=LocalDate.now().toString()
                mins.put(day,mins.optInt(day)+1);s.save()
            }}
        }
    }
    Column(Modifier.fillMaxSize()){
        Row(Modifier.fillMaxWidth().padding(horizontal=16.dp),verticalAlignment=Alignment.CenterVertically){
            Button(onClick={
                when{
                    s.download!=""->{s.current=null;s.page=4}
                    last!=null && m==null->s.open(last)
                    else->s.timer=if(s.timer==0)1500 else 0
                }
            },contentPadding=PaddingValues(horizontal=18.dp,vertical=8.dp)){
                Text(when{ s.download!=""->s.download;s.timer>0->"◷  %02d:%02d".format(s.timer/60,s.timer%60)
                    last!=null && m==null->"↗  К уроку";else->"◷  25 мин" })
            }
            Spacer(Modifier.weight(1f))
            if(m!=null)TextButton(onClick={s.current=null}){Text("Закрыть")}
            else Text("OlympRadar",style=MaterialTheme.typography.titleMedium)
        }
        if(s.notice.isNotEmpty())TextButton(onClick={s.notice=""}){Text(s.notice+"  ×")}
        Box(Modifier.weight(1f).fillMaxWidth()){
            if(m==null && s.page==0)Catalog(s)
            else key(m?.id,s.page){
                Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                    if(m!=null)Reader(s,m) else{
                        Text(sections[s.page],style=MaterialTheme.typography.displaySmall)
                        when(s.page){
                            1->Practice(s)
                            2->Planner(s)
                            3->Tutor(s,last)
                            4->Cabinet(s,gate)
                        }
                    }
                }
            }
        }
        if(m==null)NavigationBar(windowInsets=WindowInsets(0,0,0,0)){
            sections.forEachIndexed{i,t->NavigationBarItem(s.page==i,{s.page=i},
                icon={Icon(icons[i],t)},label={Text(t,maxLines=1,fontSize=10.sp)})}
        }
    }
    if(s.showQR!="")Qr(s)
}
@Composable fun Catalog(s:Study){
    var filter by remember{mutableStateOf("Все")}
    var grade by remember{mutableStateOf("")}
    val track=s.data.section("track")
    val snapshot by s.disk.collectAsState()
    val found=remember(s.query,s.sub,grade,filter,snapshot,s.revision){
        s.items.filter{m->
            (s.sub==""||s.sub==m.getString("subject")) &&
            (grade==""||m.optJSONArray("grades")?.toString()?.contains("\"$grade\"")==true) &&
            (s.index[m.id]?.contains(s.query.trim().lowercase())==true) &&
            when(filter){
                "Сезон"->m.optString("deadline")>=LocalDate.now().toString()
                "Мой сезон"->s.data.getJSONArray("reminders").toString().contains("\""+m.id+"\"")
                "Трек"->track.has(m.id)
                "Офлайн"->m.optString("url").startsWith("/lessons/")||s.available(m)
                "Без VPN"->m.optBoolean("noVpn")
                "Олимпиады"->m.optString("formats").contains("olympiads")
                else->true
            }
        }.sortedByDescending{it.optString("url").startsWith("/lessons/")}.sortedBy{if(filter.endsWith("езон"))it.optString("deadline") else ""}
    }
    LazyColumn(Modifier.fillMaxSize(),contentPadding=PaddingValues(16.dp),verticalArrangement=Arrangement.spacedBy(10.dp)){
        item{
            Text("Библиотека",style=MaterialTheme.typography.displaySmall)
            Text("${found.size} из ${s.items.size} материалов",style=MaterialTheme.typography.bodyMedium)
            Field(s.query,"Тема или название"){s.query=it}
            if(s.query.startsWith("https://"))Option("Открыть в читалке или плеере"){
                personal(s.query.trim())?.let{s.open(it)}?:run{s.notice="Нужна ссылка на видео или PDF"}
            }
            Strip { listOf("Все","Трек","Офлайн","Олимпиады","Сезон","Мой сезон","Без VPN").forEach{v->FilterChip(filter==v,{filter=v},{Text(v)})} }
            Strip { Option("Все предметы"){s.sub=""}
                s.subjects.forEach{sub-> FilterChip(s.sub==sub.id,{s.sub=sub.id},{Text(sub.getString("short"))})} }
            Strip { Option("Класс · все"){grade=""}
                (5..11).forEach{n->FilterChip(grade==n.toString(),{grade=n.toString()},{Text("$n")})} }
        }
        items(found,key={it.id}){Tile(s,it)}
    }
}
@Composable fun Cabinet(s:Study,gate:Gate){
    val scope=rememberCoroutineScope()
    val p=s.data
    val prefs=p.section("prefs")
    val export=rememberLauncherForActivityResult(CreateDocument("application/json")){uri->
        if(uri!=null)scope.launch{
            val json=p.toString()
            s.notice=runCatching{withContext(Dispatchers.IO){checkNotNull(s.app.contentResolver.openOutputStream(uri)).bufferedWriter().use{it.write(json)}};"Профиль сохранён"}.getOrDefault("Ошибка записи")
        }
    }
    var pending by remember{mutableStateOf<Obj?>(null)}
    val choose=rememberLauncherForActivityResult(OpenDocument()){uri->
        if(uri!=null)scope.launch{
            runCatching{withContext(Dispatchers.IO){
                checkNotNull(s.app.contentResolver.openInputStream(uri)).bufferedReader().use{r->
                    val raw=StringBuilder();val buf=CharArray(8192)
                    while(true){val n=r.read(buf);if(n<0)break;raw.append(buf,0,n);require(raw.length<=8000000)}
                    profile(raw.toString())
                }
            }}.onSuccess{pending=it}.onFailure{s.notice="Неверный файл. Профиль не изменён"}
        }
    }
    pending?.let{newData->AlertDialog(onDismissRequest={pending=null},title={Text("Заменить текущий профиль?")},
        confirmButton={Option("Импортировать"){s.data=newData;s.save();pending=null}},
        dismissButton={Option("Отмена"){pending=null}})}
    val minutes=p.section("minutes")
    Text("${minutes.keysList().sumOf{minutes.getInt(it)}} мин · ${minutes.length()} дней · ${p.section("lessons").length()} занятий")
    Strip{Option("Экспорт JSON"){export.launch("OlympRadar.json")};Option("Импорт"){choose.launch(arrayOf("application/json","text/plain"))}}
    Strip{
        Option("Тема"){p.put("theme",if(p.getString("theme")=="dark")"light" else "dark");s.save()}
        Option("A−"){prefs.put("size",maxOf(90,prefs.getInt("size")-10));s.save()}
        Option("A+"){prefs.put("size",minOf(130,prefs.getInt("size")+10));s.save()}
        Option(if(s.timer>0)"Остановить" else "Таймер"){s.timer=if(s.timer>0)0 else 1500}
    }
    Text("Фоновые загрузки · "+if(prefs.optBoolean("wifi"))"безлимитная сеть" else "любая сеть")
    Switch(checked=prefs.optBoolean("wifi"),onCheckedChange={prefs.put("wifi",it);s.save()})
    s.items.filter{s.available(it)}.forEach{Tile(s,it)}
    var pin by remember{mutableStateOf("")}
    var repeatPin by remember{mutableStateOf("")}
    Secret(pin,if(gate.enabled)"Изменить PIN" else "Защита входа · PIN из 6–12 цифр"){pin=it.take(12)}
    Secret(repeatPin,"Повторить PIN"){repeatPin=it.take(12)}
    Option("Включить биометрию и PIN"){
        if(pin!=repeatPin||!pin.matches(Regex("[0-9]{6,12}")))s.notice="Проверь PIN и повтор"
        else scope.launch{val code=pin;withContext(Dispatchers.Default){gate.set(code)};pin="";repeatPin="";s.notice="Вход защищён"}
    }
    val ids=p.section("track").keysList().take(200)
    if(ids.isNotEmpty())Option("Поделиться треком · QR"){s.showQR=share(Obj().put("kind","list").put("name","Мой трек").put("ids",org.json.JSONArray(ids)))}
    ActivityMap(s)
    Collections(s)
    Text("Недавние",style=MaterialTheme.typography.titleLarge)
    val visits=p.section("visits")
    visits.keysList().sortedByDescending{visits.optString(it)}.take(12).mapNotNull{s.byId[it]}.forEach{Tile(s,it)}
}
