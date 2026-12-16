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
import androidx.compose.animation.*
import androidx.compose.animation.core.tween
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.shape.CircleShape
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
            val scheme=if(dark)darkColorScheme(background=Color(0xff171816),surface=Color(0xff171816),primary=Color(0xffffa37b),onPrimary=Color(0xff231b16),secondaryContainer=Color(0xff383934),onSecondaryContainer=Color.White,surfaceVariant=Color(0xff292a27))
            else lightColorScheme(background=Color(0xfffaf9f5),surface=Color(0xfffaf9f5),primary=Color(0xffac4526),onPrimary=Color.White,secondaryContainer=Color(0xffebe9e2),onSecondaryContainer=Color(0xff22231f),surfaceVariant=Color(0xffeeece6),onSurface=Color(0xff20201e),onSurfaceVariant=Color(0xff595851))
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
@Composable fun Option(label:String,action:()->Unit){
    Surface(onClick=action,shape=RoundedCornerShape(13.dp),color=MaterialTheme.colorScheme.secondaryContainer){
        Text(label,Modifier.padding(horizontal=15.dp,vertical=12.dp),fontSize=14.sp,fontWeight=FontWeight.Medium)
    }
}
@Composable fun Heading(text:String){
    Text(text,fontFamily=FontFamily.Serif,fontSize=35.sp,lineHeight=41.sp,letterSpacing=(-1).sp,modifier=Modifier.padding(vertical=6.dp))
}
@Composable fun Tile(s:Study,m:Obj){
    val lesson=s.data.section("lessons").optJSONObject(m.id)
    val offline=s.available(m)||m.optString("url").startsWith("/lessons/")
    val type=when{m.optString("url").endsWith(".pdf")->"PDF";m.optString("url").endsWith(".mp4")->"▶";m.optString("formats").contains("olympiads")->"◎";else->"↗"}
    val accent=if(offline)Color(0xffb55936) else Color(0xff57756b)
    Row(Modifier.fillMaxWidth().clickable{s.open(m)}.padding(vertical=15.dp),verticalAlignment=Alignment.CenterVertically){
        Box(Modifier.size(46.dp,54.dp).background(accent.copy(alpha=.14f),RoundedCornerShape(10.dp)),contentAlignment=Alignment.Center){
            Text(type,color=accent,fontSize=if(type=="PDF")13.sp else 22.sp,fontWeight=FontWeight.Bold)
        }
        Column(Modifier.weight(1f).padding(horizontal=13.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
            Text(m.title,fontSize=17.sp,lineHeight=21.sp,fontWeight=FontWeight.Medium,maxLines=3,overflow=TextOverflow.Ellipsis)
            Text((s.labels[m.optString("subject")]?:"")+"  ·  "+(if(offline)"Офлайн" else m.optString("org")),fontSize=12.sp,lineHeight=16.sp,maxLines=1,overflow=TextOverflow.Ellipsis,color=MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Text(if(lesson?.optBoolean("done")==true)"✓" else "›",fontSize=21.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
    }
    HorizontalDivider(color=MaterialTheme.colorScheme.onSurface.copy(alpha=.09f))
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
    val drawer=rememberDrawerState(DrawerValue.Closed)
    val scope=rememberCoroutineScope()
    ModalNavigationDrawer(drawerState=drawer,drawerContent={
        ModalDrawerSheet(drawerContainerColor=MaterialTheme.colorScheme.surface,modifier=Modifier.width(302.dp)){
            Column(Modifier.verticalScroll(rememberScrollState()).padding(18.dp)){
                Heading("OlympRadar")
                sections.forEachIndexed{i,t->
                    NavigationDrawerItem(label={Text(t)},selected=s.page==i,icon={Icon(icons[i],null)},onClick={
                        s.current=null;s.page=i;scope.launch{drawer.close()}
                    })
                }
                Text("НЕДАВНИЕ",Modifier.padding(vertical=20.dp),fontSize=11.sp,letterSpacing=2.sp)
                val v=s.data.section("visits")
                v.keysList().sortedByDescending{v.optString(it)}.mapNotNull{s.byId[it]}.take(8).forEach{row->
                    Text(row.title,Modifier.fillMaxWidth().clickable{s.open(row);scope.launch{drawer.close()}}.padding(vertical=12.dp),maxLines=2)
                }
            }
        }
    }){
    Column(Modifier.fillMaxSize()){
        Row(Modifier.fillMaxWidth().padding(horizontal=16.dp),verticalAlignment=Alignment.CenterVertically){
            Button(colors=ButtonDefaults.buttonColors(containerColor=MaterialTheme.colorScheme.onSurface,contentColor=MaterialTheme.colorScheme.surface),onClick={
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
            else {
                IconButton(onClick={s.page=4}){Icon(Icons.Default.Person,"Профиль")}
                IconButton(onClick={scope.launch{drawer.open()}}){Icon(Icons.Default.Menu,"Меню")}
            }
        }
        if(s.notice.isNotEmpty())TextButton(onClick={s.notice=""}){Text(s.notice+"  ×")}
        Box(Modifier.weight(1f).fillMaxWidth()){
            AnimatedContent(targetState=s.page to m?.id,transitionSpec={
                (fadeIn(tween(190))+slideInVertically(tween(230)){it/28}) togetherWith fadeOut(tween(100))
            },label="lesson"){state->
            val row=state.second?.let{s.byId[it]?:m}
            if(row==null && state.first==0)Catalog(s)
            else key(state){
                Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(18.dp),verticalArrangement=Arrangement.spacedBy(12.dp)){
                    if(row!=null)Reader(s,row) else{
                        Heading(sections[state.first])
                        when(state.first){
                            1->Practice(s)
                            2->Planner(s)
                            3->Tutor(s,last)
                            4->Cabinet(s,gate)
                        }
                    }
                }
            }
        }
        }
        if(m==null)Surface(Modifier.fillMaxWidth().padding(12.dp,7.dp),color=MaterialTheme.colorScheme.onSurface,shape=RoundedCornerShape(31.dp),shadowElevation=6.dp){
            Row(Modifier.padding(6.dp),verticalAlignment=Alignment.CenterVertically){
                sections.take(4).forEachIndexed{i,t->
                    val chosen=s.page==i
                    val bg by animateColorAsState(if(chosen)MaterialTheme.colorScheme.surface else Color.Transparent,label="tab")
                    Box(Modifier.weight(1f).height(44.dp).background(bg,CircleShape).clickable{s.page=i},contentAlignment=Alignment.Center){
                        Text(t,color=if(chosen)MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.surface,fontSize=13.sp,maxLines=1)
                    }
                }
            }
        }
    }
    }
    if(s.showQR!="")Qr(s)
}
@Composable fun Catalog(s:Study){
    var filter by remember{mutableStateOf("Все")}
    var grade by remember{mutableStateOf("")}
    var expanded by remember{mutableStateOf(false)}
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
            Heading("Библиотека")
            Admissions(s)
            val totals=remember(s.items){s.items.flatMap{r->r.getJSONArray("formats").let{a->List(a.length()){a.getString(it)}}}.groupingBy{it}.eachCount()}
            Text("${s.items.size} материалов  ·  ${totals["courses"]?:0} курсов  ·  ${totals["olympiads"]?:0} олимпиад",fontSize=13.sp,color=MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(20.dp))
            Surface(color=MaterialTheme.colorScheme.surfaceVariant,shape=RoundedCornerShape(24.dp)){
                Row(Modifier.fillMaxWidth().padding(start=15.dp),verticalAlignment=Alignment.CenterVertically){
                    Icon(Icons.Default.Search,null)
                    Box(Modifier.weight(1f).padding(10.dp)){
                        if(s.query=="")Text("Тема или ссылка",color=MaterialTheme.colorScheme.onSurfaceVariant)
                        androidx.compose.foundation.text.BasicTextField(s.query,{s.query=it},Modifier.fillMaxWidth(),singleLine=true,textStyle=LocalTextStyle.current.copy(color=MaterialTheme.colorScheme.onSurface))
                    }
                    if(s.query!="")IconButton(onClick={s.query=""}){Icon(Icons.Default.Close,"Очистить")}
                    TextButton(onClick={expanded=!expanded}){Text(if(expanded)"Готово" else "Фильтры")}
                }
            }
            if(s.query.startsWith("https://"))Option("Открыть в читалке или плеере"){
                personal(s.query.trim())?.let{s.open(it)}?:run{s.notice="Нужна ссылка на видео или PDF"}
            }
            androidx.compose.animation.AnimatedVisibility(visible=expanded){Column{
            Strip { listOf("Все","Трек","Офлайн","Олимпиады","Сезон","Мой сезон","Без VPN").forEach{v->FilterChip(filter==v,{filter=v},{Text(v)})} }
            Strip { Option("Все предметы"){s.sub=""}
                s.subjects.forEach{sub-> FilterChip(s.sub==sub.id,{s.sub=sub.id},{Text(sub.getString("short"))})} }
            Strip { Option("Класс · все"){grade=""}
                (5..11).forEach{n->FilterChip(grade==n.toString(),{grade=n.toString()},{Text("$n")})} }
            }}
            Row(Modifier.fillMaxWidth().padding(top=20.dp),verticalAlignment=Alignment.CenterVertically){
                Text(if(filter=="Все")"Материалы" else filter,fontFamily=FontFamily.Serif,fontSize=22.sp)
                Spacer(Modifier.weight(1f))
                Text("${found.size}",color=MaterialTheme.colorScheme.primary,fontWeight=FontWeight.Bold)
            }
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
    pending?.let{newData->AlertDialog(onDismissRequest={pending=null},title={Text("Как перенести прогресс?")},
        text={Column{Text("Можно объединить уроки, конспекты и закладки. Позиция берётся из последней записи, время за день по максимуму. В трек, планы, задачи и подборки добавляются только новые записи. Настройки и напоминания остаются на устройстве.")
            Option("Объединить"){runCatching{joinLessons(s.data,newData)}.onSuccess{s.data=it;s.save();pending=null;s.notice="Объединено"}.onFailure{s.notice="Не удалось объединить. Проверьте размер заметок и число закладок.";pending=null}}}},
        confirmButton={Option("Заменить всё"){s.data=newData;s.save();pending=null}},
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
    Option("Обновить каталог"){updateCatalog(s.app,true);s.notice="Обновление запрошено"}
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
