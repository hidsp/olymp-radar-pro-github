package pro.radar.study

import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts.CreateDocument
import androidx.compose.runtime.*
import java.io.OutputStream
import java.time.Instant
import java.time.format.DateTimeFormatter
import java.time.ZoneOffset
import java.util.UUID
import kotlinx.coroutines.*

private fun escapeCalendar(s:String)=s.replace("\\","\\\\").replace("\r","").replace("\n","\\n").replace(";","\\;").replace(",","\\,")
fun calendarFile(plan:Obj):String {
    val dates=forecast(plan)
    val stamp=DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'",java.util.Locale.ROOT).withZone(ZoneOffset.UTC).format(Instant.now())
    val lines=mutableListOf("BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//OlympRadar//Study//RU")
    plan.rows("tasks").forEachIndexed{i,t->
        val day=dates[i].format(DateTimeFormatter.BASIC_ISO_DATE)
        val uid=UUID.nameUUIDFromBytes((plan.optString("subject")+"-"+day+"-"+i+"-"+t.title).toByteArray())
        val a=t.getJSONArray("actions")
        lines+=listOf("BEGIN:VEVENT","UID:$uid@olympradar","DTSTAMP:$stamp","DTSTART;VALUE=DATE:$day",
            "SUMMARY:"+escapeCalendar(t.title),"DESCRIPTION:"+escapeCalendar((0 until a.length()).joinToString("\n"){a.getString(it)}),"END:VEVENT")
    }
    lines+="END:VCALENDAR"
    return buildString{
        for(line in lines){
            var n=0
            line.codePoints().toArray().forEach{cp->
                val str=String(Character.toChars(cp))
                val bytes=str.toByteArray().size
                if(n+bytes>75){append("\r\n ");n=1}
                append(str);n+=bytes
            }
            append("\r\n")
        }
    }
}
private fun printPlan(plan:Obj,out:OutputStream){
    val doc=PdfDocument()
    try{
        val paint=Paint(Paint.ANTI_ALIAS_FLAG)
        var pageNumber=1
        fun next()=doc.startPage(PdfDocument.PageInfo.Builder(595,842,pageNumber++).create())
        var page=next()
        var y=50f
        fun paragraph(text:String,size:Float){
            paint.textSize=size
            paint.isFakeBoldText=size>13
            var tail=text.replace('\n',' ')
            while(tail.isNotEmpty()){
                if(y>796){doc.finishPage(page);page=next();y=50f}
                val limit=paint.breakText(tail,true,509f,null).coerceAtLeast(1)
                val count=if(limit<tail.length)tail.lastIndexOf(' ',limit).takeIf{it>0}?:limit else limit
                page.canvas.drawText(tail.take(count),43f,y,paint)
                tail=tail.drop(count).trimStart()
                y+=size+6
            }
            y+=5
        }
        paragraph("OlympRadar · "+plan.title,20f)
        paragraph(plan.optString("goal"),13f)
        val dates=forecast(plan)
        plan.rows("tasks").forEachIndexed{i,t->
            paragraph(dates[i].toString()+"   "+t.title,15f)
            val a=t.getJSONArray("actions")
            repeat(a.length()){paragraph("• "+a.getString(it),12f)}
        }
        doc.finishPage(page)
        doc.writeTo(out)
    }finally{doc.close()}
}
@Composable fun Exports(s:Study,p:Obj){
    val scope=rememberCoroutineScope()
    fun write(uri:android.net.Uri?,pdf:Boolean){
        if(uri==null)return
        val copy=Obj(p.toString())
        scope.launch{
            s.notice=runCatching{withContext(Dispatchers.IO){
                requireNotNull(s.app.contentResolver.openOutputStream(uri,"wt")).use{out->
                    if(pdf)printPlan(copy,out) else out.write(calendarFile(copy).toByteArray())
                }
            }}.fold({"План сохранён"},{"Не удалось записать файл"})
        }
    }
    val pdf=rememberLauncherForActivityResult(CreateDocument("application/pdf")){write(it,true)}
    val ics=rememberLauncherForActivityResult(CreateDocument("text/calendar")){write(it,false)}
    Strip{Option("Скачать PDF"){pdf.launch("OlympRadar.pdf")};Option("Календарь ICS"){ics.launch("OlympRadar.ics")}}
}
