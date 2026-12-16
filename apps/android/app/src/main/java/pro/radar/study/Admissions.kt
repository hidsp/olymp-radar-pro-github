package pro.radar.study

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.json.JSONArray
import org.json.JSONObject

@Composable fun Admissions(s:Study){
    var expanded by remember{mutableStateOf(false)}
    var query by remember{mutableStateOf("")}
    var detailed by remember{mutableStateOf(true)}
    var limit by remember{mutableIntStateOf(8)}
    Option(if(expanded)"Скрыть льготы" else "Льготы вузов · БВИ и 100 баллов"){expanded=!expanded}
    if(!expanded)return
    val directory=remember{runCatching{JSONArray(s.app.assets.open("universities.json").bufferedReader().use{it.readText()})}.getOrDefault(JSONArray())}
    val rules=remember{runCatching{JSONObject(s.app.assets.open("rights.json").bufferedReader().use{it.readText()})}.getOrDefault(JSONObject())}
    val sources=listOf("МГУ" to "https://cpk.msu.ru/files/2026/olymp_benefits.pdf","НИУ ВШЭ" to "https://ba.hse.ru/mirror/pubs/share/1131719659","ННГУ" to "https://www.unn.ru/site/images/docs/priem/2026/Pril_6_Pravila_priema_2026.pdf")
    Text("Архив 2026 года. Условия 2027 могут измениться. Сверяйте официальный документ.")
    Strip{FilterChip(detailed,{detailed=true;limit=8},{Text("Условия трёх вузов")});FilterChip(!detailed,{detailed=false;limit=8},{Text("Справочник")})}
    Field(query,"Вуз, олимпиада, программа"){query=it;limit=8}
    val found=remember(detailed,query){
        val all=mutableListOf<Pair<String,String>>()
        if(detailed){
            val values=rules.optJSONArray("values")?:JSONArray()
            val rows=rules.optJSONArray("rows")?:JSONArray()
            for(i in 0 until rows.length()){
                val r=rows.getJSONArray(i)
                val source=sources.getOrNull(r.getInt(0))?:continue
                val name=source.first+" · "+(2 until r.length()).joinToString(" · "){values.optString(r.getInt(it))}
                all.add(name to (source.second+"#page="+r.getInt(1)))
            }
        }else for(i in 0 until directory.length()){
            val r=directory.getJSONArray(i);all.add(r.getString(1) to r.getString(2))
        }
        all.filter{row->query.trim().split(Regex("\\s+")).all{word->row.first.contains(word,true)}}
    }
    Text("Найдено: "+found.size)
    found.take(limit).forEach{(label,url)->Column(Modifier.padding(vertical=8.dp)){Text(label);Option("Документ вуза ↗"){openUrl(s,url)}}}
    if(found.size>limit)Option("Показать ещё"){limit+=16}
}
