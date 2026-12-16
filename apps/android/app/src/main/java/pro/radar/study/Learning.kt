package pro.radar.study

import android.graphics.Bitmap
import android.content.Intent
import androidx.compose.runtime.*
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.unit.dp
import androidx.compose.ui.graphics.ColorFilter
import kotlinx.coroutines.*
import org.json.JSONArray
import java.time.LocalDate
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter

@Composable fun Qr(s:Study){
    val url=s.showQR
    val code=remember(url){runCatching{
        val matrix=QRCodeWriter().encode(url,BarcodeFormat.QR_CODE,640,640)
        val pixels=IntArray(640*640){if(matrix[it%640,it/640])android.graphics.Color.BLACK else android.graphics.Color.WHITE}
        Bitmap.createBitmap(pixels,640,640,Bitmap.Config.ARGB_8888)
    }.getOrNull()}
    AlertDialog(onDismissRequest={s.showQR=""},title={Text("Поделиться")},
        text={if(code!=null)Image(code.asImageBitmap(),"QR") else Text("Длинная ссылка доступна через меню отправки")},
        confirmButton={Option("Отправить"){
            val send=Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,url)
            s.app.startActivity(Intent.createChooser(send,"Поделиться").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }},dismissButton={Option("Закрыть"){s.showQR=""}})
}
@Composable fun Formula(s:Study,m:Obj){
    val tex=m.getString("formula")
    val image=remember(m.id){
        runCatching { s.app.assets.open("math/"+m.id+".png").use{
            android.graphics.BitmapFactory.decodeStream(it)?.asImageBitmap()
        } }.getOrNull()
    }
    if(image==null)Text(tex)
    else Image(image,"Формула · "+tex,Modifier.fillMaxWidth().height(62.dp),
        colorFilter=ColorFilter.tint(MaterialTheme.colorScheme.onSurface))
}
@Composable fun Practice(s:Study){
    val records=s.data.section("practice")
    var order by remember{mutableStateOf(s.db.rows("problems"))}
    var index by remember{mutableIntStateOf(0)}
    Strip {
        Option("Пробник"){order=order.shuffled();index=0;s.timer=1800}
        Option("Ошибки"){order=order.sortedByDescending{records.optJSONObject(it.id)?.optInt("mistakes")?:0};index=0}
        Option("★"){order=order.sortedByDescending{records.optJSONObject(it.id)?.optBoolean("stars")==true};index=0}
    }
    val m=order[index]
    key(m.id){
        var input by remember{mutableStateOf("")}
        var hints by remember{mutableIntStateOf(0)}
        var result by remember{mutableStateOf("")}
        var reveal by remember{mutableStateOf(false)}
        val r=records.optJSONObject(m.id)?:Obj("""{"stars":false,"mistakes":0,"solved":0,"last":""}""").put("review",LocalDate.now().toString())
        Text("${index+1} / ${order.size}   ·   "+m.getString("topic"),style=MaterialTheme.typography.headlineSmall)
        Formula(s,m)
        Text(m.getString("question"))
        Field(input,"Числовой ответ"){input=it.take(100)}
        Strip {
            Option("Проверить"){
                val n=input.trim().replace(',','.').toDoubleOrNull()
                if(n!=null && n.isFinite()){
                    val ok=kotlin.math.abs(m.getDouble("answer")-n)<1e-6
                    result=if(ok)"Верно!" else "Попробуй ещё раз"
                    val k=if(ok)"solved" else "mistakes"
                    r.put(k,r.getInt(k)+1).put("last",input).put("review",LocalDate.now().plusDays(if(ok)7L else 1L).toString())
                    records.put(m.id,r);s.save()
                }else result="Введи число"
            }
            Option("Подсказка"){hints=minOf(hints+1,m.getJSONArray("hints").length())}
            Option(if(r.getBoolean("stars"))"★" else "☆"){records.put(m.id,r.put("stars",!r.getBoolean("stars")));s.save()}
        }
        Text(result)
        repeat(hints){Text(m.getJSONArray("hints").getString(it))}
        Option(if(reveal)"Скрыть" else "Решение"){reveal=!reveal}
        if(reveal)Text(m.getString("solution"))
        s.byId[m.optString("lesson")]?.let { Tile(s,it) }
        Text("Ошибок: "+r.getInt("mistakes")+" · Повторение "+r.getString("review"))
        Option("Дальше →"){index=(index+1)%order.size}
        Lab()
        Scratchpad()
    }
}
@Composable fun Planner(s:Study){
    val plans=s.data.section("plans")
    var subject by remember{mutableStateOf(s.data.optJSONObject("plan")?.optString("subject")?:"economics")}
    val chosen=s.subjects.find{it.id==subject}?:s.subjects.first()
    var goal by remember{mutableStateOf("")}
    var weeks by remember{mutableIntStateOf(4)}
    Strip{s.subjects.forEach{item->FilterChip(item.id==subject,{subject=item.id},{Text(item.getString("short")+(if(plans.has(item.id))" •" else ""))})}}
    Field(goal,"Целевая олимпиада"){goal=it.take(120)}
    Strip{listOf(2,4,8,12).forEach{n->FilterChip(weeks==n,{weeks=n},{Text("$n нед.")})}}
    val p=plans.optJSONObject(subject)
    if(p==null){
        var school by remember{mutableIntStateOf(30)}
        var hours by remember{mutableIntStateOf(4)}
        var weekend by remember{mutableStateOf(setOf(0))}
        var deadline by remember{mutableStateOf("")}
        Field(deadline,"Дата олимпиады · ГГГГ-ММ-ДД"){deadline=it.take(10)}
        val date=runCatching{LocalDate.parse(deadline)}.getOrNull()
        val free=minOf(hours,maxOf(2,48-school))
        Text("Школа · $school ч в неделю")
        Slider(school.toFloat(),{school=it.toInt()},valueRange=0f..46f,steps=45)
        Text("Подготовка · $free ч при бюджете 48 ч в неделю")
        Slider(hours.toFloat(),{hours=it.toInt()},valueRange=2f..20f,steps=17)
        Text("Выходные")
        Strip{listOf("Вс","Пн","Вт","Ср","Чт","Пт","Сб").forEachIndexed{i,d->
            FilterChip(i in weekend,{weekend=if(i in weekend)weekend-i else if(weekend.size<6)weekend+i else weekend},{Text(d)})
        }}
        Option("Составить план"){
        if(deadline.isNotEmpty() && (date==null || date.isBefore(LocalDate.now()))){
            s.notice="Нужна корректная дата в будущем"
            return@Option
        }
        val fresh=route(s.db,chosen,weeks,goal).put("daysOff",JSONArray(weekend))
            .put("schoolHours",school).put("budget",48).put("hours",free).put("summary","$free ч в неделю")
        if(date!=null)fresh.put("deadline",date.toString())
        plans.put(subject,fresh);s.data.put("plan",fresh);s.save()
        }
    }else{
        Text(p.title+" · "+p.optString("goal"),style=MaterialTheme.typography.titleLarge)
        Exports(s,p)
        Option("Поделиться · QR"){s.showQR=share(Obj().put("kind","plan").put("plan",p))}
        val completed=p.optJSONArray("completed")?:JSONArray()
        val done=(0 until completed.length()).map{completed.getInt(it)}.toMutableSet()
        val dates=forecast(p)
        Text("Пройдено ${done.size} из ${dates.size} · ${p.optString("summary")}")
        LinearProgressIndicator(progress={done.size.toFloat()/dates.size},modifier=Modifier.fillMaxWidth())
        val pending=dates.filterIndexed{i,_->i !in done}
        if(pending.isNotEmpty()){
            val last=pending.last()
            Text("Прогноз завершения · $last")
            if(p.has("deadline") && last>LocalDate.parse(p.getString("deadline")))Text("Расписание выходит за срок олимпиады")
        }
        Option("Сохранить материалы курса"){
            val course=p.rows("tasks").flatMap{t->val ids=t.getJSONArray("materialIds");(0 until ids.length()).map{ids.getString(it)}}
                .distinct().mapNotNull{s.byId[it]}.filter{it.optBoolean("download")}
            course.forEach{s.queue(it)}
            s.notice="Доступно для загрузки · ${course.size}"
        }
        p.rows("tasks").forEachIndexed{i,t->
            val due=dates[i]
            Card(Modifier.fillMaxWidth()){
                Column(Modifier.padding(14.dp)){
                    Text(due.toString(),style=MaterialTheme.typography.labelLarge)
                    Text(t.title,style=MaterialTheme.typography.titleMedium)
                    val a=t.getJSONArray("actions")
                    repeat(a.length()){Text("· "+a.getString(it))}
                    val ids=t.getJSONArray("materialIds")
                    repeat(ids.length()){n->s.byId[ids.getString(n)]?.let{m->TextButton(onClick={s.open(m)}){Text(m.title)}}}
                    Strip{
                        Option(if(i in done)"✓ Пройдено" else "Завершить"){
                            if(!done.add(i))done.remove(i)
                            p.put("completed",JSONArray(done));s.data.put("plan",p);s.save()
                        }
                        Option("В календарь"){addEvent(s,due,t.title)}
                        Option("Скачать"){repeat(ids.length()){n->s.byId[ids.getString(n)]?.let{s.queue(it)}}}
                    }
                }
            }
        }
    }
}
@Composable fun Tutor(s:Study,last:Obj?){
    val scope=rememberCoroutineScope()
    var query by remember{mutableStateOf("")}
    var token by remember{mutableStateOf("")}
    var answer by remember{mutableStateOf("")}
    var hits by remember{mutableStateOf(listOf<Obj>())}
    var context by remember{mutableStateOf(false)}
    var engine by remember{mutableStateOf("Поиск")}
    var busy by remember{mutableStateOf(false)}
    Strip{listOf("Поиск","Ollama","OpenAI").forEach{mode->FilterChip(engine==mode,{engine=mode;answer=""},{Text(mode)})}}
    if(engine=="Ollama")Text("Модель на этом устройстве · 127.0.0.1:11434")
    if(engine=="OpenAI")Text("Запрос и заголовки с описаниями отправляются в OpenAI.")
    Field(query,"Разобрать тему"){query=it.take(3000)}
    if(last!=null)FilterChip(context,{context=!context},{Text("Учесть урок · "+last.title)})
    if(engine=="OpenAI")Secret(token,"API-ключ на этот сеанс"){token=it.trim()}
    Option(if(busy)"Думаю…" else "Разобрать"){
        if(busy)return@Option
        val terms=query.lowercase().split(Regex("[^а-яёa-z0-9]+")).filter{it.length>2}.map{it.take(5)}
        hits=(listOfNotNull(last?.takeIf{context})+s.items.map{m->m to terms.count{s.index[m.id]!!.contains(it)}}
            .filter{it.second>0}.sortedByDescending{it.second}.map{it.first}).distinctBy{it.id}.take(5)
        val local=if(hits.isEmpty())"Попробуй указать тему точнее" else "В каталоге · "+hits.first().optString("desc")
        answer=local
        if(engine=="Ollama" || (engine=="OpenAI" && token!=""))scope.launch{
            busy=true;val useLocal=engine=="Ollama"
            val q=query;val rows=hits;val secret=token
            answer=runCatching{withContext(Dispatchers.IO){if(useLocal)ollama(q,rows) else ask(q,rows,secret)}}.getOrDefault("Модель недоступна. "+local)
            busy=false
        }
    }
    if(busy)LinearProgressIndicator(Modifier.fillMaxWidth())
    Text(answer,Modifier.animateContentSize())
    hits.forEach{Tile(s,it)}
}
