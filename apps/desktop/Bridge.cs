using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;
using System.IO;
using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Net.Http;
using System.Net.Http.Json;
using System.Windows;
using System.Windows.Threading;

namespace OlympRadar;
internal sealed partial class Desk
{
    const string Origin="https://study.olympradar.test";
    bool importing;
    string lastList="";
    static readonly HttpClient http=new(new HttpClientHandler{AllowAutoRedirect=false,UseProxy=false}) {Timeout=TimeSpan.FromSeconds(75)};
    async Task Initialize(){
        try{
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Root,"Browser"));
            await pane.EnsureCoreWebView2Async(env);
            var view=pane.CoreWebView2;
            view.Settings.AreHostObjectsAllowed=false;
            view.Settings.AreDevToolsEnabled=Program.Test;
            view.SetVirtualHostNameToFolderMapping("study.olympradar.test",Program.Content,CoreWebView2HostResourceAccessKind.Deny);
            view.NavigationStarting+=(_,e)=>{if(!e.Uri.StartsWith(Origin+"/",StringComparison.Ordinal))e.Cancel=true;};
            view.NewWindowRequested+=(_,e)=>{e.Handled=true;if(e.IsUserInitiated&&Secure(e.Uri))Launch(e.Uri);};
            view.WebMessageReceived+=(_,e)=>{
                if(!e.Source.StartsWith(Origin+"/",StringComparison.Ordinal))return;
                try{Receive(JsonNode.Parse(e.WebMessageAsJson)!.AsObject());}
                catch(Exception err){Program.Trace(err.ToString());status.Text="Не удалось прочитать данные";if(Program.Test)Application.Current.Shutdown(7);}
            };
            view.Navigate(Origin+"/index.html");
            if(Program.Test){
                await Task.Delay(TimeSpan.FromSeconds(65));
                Program.Trace("Timeout waiting for UI");
                Application.Current.Shutdown(8);
            }
        }catch(Exception err){
            Program.Trace(err.ToString());
            status.Text="Не удалось открыть WebView2. Проверьте установку Microsoft Edge WebView2 Runtime.";
            if(Program.Test)Application.Current.Shutdown(5);
        }
    }
    void Post(object message){
        if(pane.CoreWebView2!=null)pane.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message));
    }
    void Receive(JsonObject msg){
        var kind=msg["kind"]!.ToString();
        var body=msg["data"];
        Program.Trace(kind);
        switch(kind){
            case "catalog":{
                if(body is not JsonArray rows || rows.Count<250 || rows.Count>5000)break;
                var incoming=new Dictionary<string,JsonObject>();
                foreach(var fixedRow in items.Where(x=>!Secure(x.Value["url"]!.ToString())))incoming[fixedRow.Key]=fixedRow.Value;
                foreach(var entry in rows.OfType<JsonObject>()){
                    string key=entry["id"]?.ToString()??"";
                    if(key.Length is 0 or >80 || incoming.ContainsKey(key) || !Secure(entry["url"]?.ToString()??"") ||
                       entry["formats"] is not JsonArray || entry["grades"] is not JsonArray || entry["title"]==null || !labels.ContainsKey(entry["subject"]?.ToString()??"")) continue;
                    if(items.TryGetValue(key,out var existing)&&existing["url"]?.ToString()==entry["url"]?.ToString()&&existing["download"]?.GetValue<bool>()==true)incoming[key]=existing;
                    else incoming[key]=entry.DeepClone().AsObject();
                }
                if(incoming.Count<300)break;
                items.Clear();
                foreach(var pair in incoming)items.Add(pair.Key,pair.Value);
                Refresh();
                break;
            }
            case "ready":
                JsonNode? initial=File.Exists(Program.ProfileFile)?JsonNode.Parse(File.ReadAllText(Program.ProfileFile)):null;
                Post(new {kind="init",data=initial});break;
            case "status":status.Text=body?.ToString()??"";importing=false;break;
            case "profile":
                var next=body!.AsObject();
                if(next["version"]?.GetValue<int>()!=1 || next["lessons"] is not JsonObject || next["track"] is not JsonObject)return;
                profile=next;
                Program.Store(Program.ProfileFile,profile.ToJsonString());
                var list=profile["track"]!.ToJsonString()+(filter=="Недавние"?profile["visits"]?.ToJsonString():"");
                if(lastList!=list){lastList=list;Refresh();}
                if(importing||!ready){UpdateNote();importing=false;}
                if(!ready){
                    ready=true;status.Text="●   Локально";
                    if(Program.Test)_=Smoke();
                }
                break;
            case "active":
                active=body!["id"]!.ToString();title.Text=body["title"]!.ToString();UpdateNote();break;
            case "open":OpenItem(body!.ToString());break;
            case "key":KeyCommand(body!.ToString());break;
            case "find":filter="Все";KeyCommand("k");query.Text=body?.ToString()??"";Refresh();break;
            case "source":
                if(items.TryGetValue(body!.ToString(),out var row)&&Secure(row["url"]!.ToString()))Launch(row["url"]!.ToString());
                break;
            case "year":
                var id=body!["id"]!.ToString();var year=body["year"]!.GetValue<int>();
                if(year is > 1950 and < 2100 && items.TryGetValue(id,out var m) && Secure(m["url"]!.ToString()))
                    Launch(m["url"]!.ToString().TrimEnd('/')+"/"+year);
                break;
            case "sample":
                if(!Program.Test)break;
                Program.Store(Path.Combine(Environment.CurrentDirectory,"desktop-transfer.json"),body!.ToJsonString());
                Program.Trace("Verified desktop launch and JSON");
                Application.Current.Shutdown(0);break;
        }
    }
    void UpdateNote(){
        updating=true;
        note.Text=profile["lessons"]?[active]?["note"]?.ToString()??"";
        updating=false;
    }
    void Import(){
        if(!ready)return;
        var dialog=new OpenFileDialog{Filter="OlympRadar JSON|*.json"};
        if(dialog.ShowDialog()!=true)return;
        try{
            if(new FileInfo(dialog.FileName).Length>8000000)throw new InvalidDataException();
            var doc=JsonNode.Parse(File.ReadAllText(dialog.FileName))!.AsObject();
            if(MessageBox.Show("Заменить профиль? Предыдущая версия сохранится в previous.json.","Импорт",MessageBoxButton.YesNo)!=MessageBoxResult.Yes)return;
            File.Copy(Program.ProfileFile,Path.Combine(Program.Root,"previous.json"),true);
            importing=true;Post(new {kind="import",data=doc});
        }catch{status.Text="Не удалось прочитать JSON";}
    }
    void Export(){
        if(!ready)return;
        var file=new SaveFileDialog{Filter="OlympRadar JSON|*.json",FileName="OlympRadar.json"};
        if(file.ShowDialog()!=true)return;
        try{Program.Store(file.FileName,profile.ToJsonString());status.Text="Профиль сохранён";}
        catch{status.Text="Проверьте доступ к файлу";}
    }
    static bool Secure(string url)=>Uri.TryCreate(url,UriKind.Absolute,out var u)&&u.Scheme=="https"&&u.IsDefaultPort&&u.UserInfo=="";
    void Launch(string path){
        try{Process.Start(new ProcessStartInfo(path){UseShellExecute=true});}
        catch{status.Text="Не удалось открыть источник";}
    }
    async Task CacheCourse(){
        try{
            int count=0;long bytes=0;
            foreach(var m in items.Values.Where(x=>x["download"]?.GetValue<bool>()==true && x["license"]!=null)){
                var url=m["url"]!.ToString();
                var ext=Path.GetExtension(url.Split('?')[0]).ToLowerInvariant();
                if(ext!=".pdf"&&ext!=".mp4")continue;
                var name=m["id"]!.ToString();
                if(!System.Text.RegularExpressions.Regex.IsMatch(name,"^[a-zA-Z0-9_-]+$"))continue;
                var dest=Path.Combine(Program.Shelf,name+ext);
                status.Text="↓ "+m["title"];
                if(url.StartsWith("/lessons/")){
                    File.Copy(Path.Combine(Program.Content,"lessons",Path.GetFileName(url)),dest+".part",true);
                }else if(Secure(url)){
                    using var response=await http.GetAsync(url,HttpCompletionOption.ResponseHeadersRead);
                    response.EnsureSuccessStatusCode();
                    await using var target=File.Create(dest+".part");
                    await response.Content.CopyToAsync(target);
                }else continue;
                File.Move(dest+".part",dest,true);
                bytes+=new FileInfo(dest).Length;count++;
            }
            status.Text=$"Сохранено {count} · {bytes/1024:N0} КБ";
        }catch{status.Text="Не удалось сохранить курс";}
    }
    async Task Ask(){
        var question=prompt.Text.Trim();
        if(question.Length==0)return;
        string context=items.TryGetValue(active,out var m)?m["title"]+" — "+m["desc"]:title.Text;
        reply.Text="Поиск модели…";
        try{
            var tags=await http.GetFromJsonAsync<JsonObject>("http://127.0.0.1:11434/api/tags");
            var model=tags!["models"]!.AsArray().Where(a=>!System.Text.RegularExpressions.Regex.IsMatch(a!["name"]!.ToString(),"embed|rerank|bge-m3|multilingual-e5",System.Text.RegularExpressions.RegexOptions.IgnoreCase)).OrderBy(a=>a!["size"]!.GetValue<long>()).First()!["name"]!.ToString();
            reply.Text=model+" · Генерация…";
            using var res=await http.PostAsJsonAsync("http://127.0.0.1:11434/api/generate",new {model,stream=false,prompt="Объясни по-русски. Урок: "+context+"\n"+question});
            res.EnsureSuccessStatusCode();
            reply.Text=(await res.Content.ReadFromJsonAsync<JsonObject>())!["response"]!.ToString();
        }catch{
            var terms=question.Split(' ',StringSplitOptions.RemoveEmptyEntries).Where(t=>t.Length>=3).ToList();
            var hits=items.Values.OrderByDescending(row=>terms.Count(t=>Match(row,t))).Where(row=>terms.Any(t=>Match(row,t))).Take(3).ToList();
            reply.Text="Ollama недоступна. "+(hits.Count>0?"Материалы в каталоге":"Уточните тему для поиска.");
            if(hits.Count>0){filter="Все";query.Text=terms.First(t=>Match(hits[0],t));layout.ColumnDefinitions[1].Width=new(282);}
        }
    }
    async Task Smoke(){
        try{
            for(var i=0;i<80;i++){
                if(await pane.ExecuteScriptAsync("!!document.querySelector('canvas')")== "true")break;
                await Task.Delay(250);
            }
            if(await pane.ExecuteScriptAsync("!!document.querySelector('canvas')")!="true")throw new InvalidDataException("PDF missing");
            Program.Trace("PDF visible");
            await CacheCourse();
            if(!File.Exists(Path.Combine(Program.Shelf,"orp-market.pdf")))throw new InvalidDataException("Cache failed");
            note.Text="Рынок";
            await Task.Delay(500);
            if(profile["lessons"]?["orp-market"]?["note"]?.ToString()!="Рынок")throw new InvalidDataException("Note sync");
            ShowPage("tasks");
            for(var i=0;i<60;i++){
                if(await pane.ExecuteScriptAsync("!!document.querySelector('.katex')")=="true")break;
                await Task.Delay(250);
            }
            if(await pane.ExecuteScriptAsync("!!document.querySelector('.katex')")!="true")throw new InvalidDataException("Math missing");
            Program.Trace("KaTeX visible");
            Post(new {kind="sample",data=JsonNode.Parse(File.ReadAllText("sample.json"))});
        }catch(Exception e){Program.Trace(e.ToString());Application.Current.Shutdown(9);}
    }
}
