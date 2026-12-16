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
                catch(Exception err){Program.Trace(err.ToString());Notify("Не удалось прочитать данные");if(Program.Test)Application.Current.Shutdown(7);}
            };
            view.Navigate(Origin+"/index.html");
            if(Program.Test){
                await Task.Delay(TimeSpan.FromSeconds(65));
                Program.Trace("Timeout waiting for UI");
                Application.Current.Shutdown(8);
            }
        }catch(Exception err){
            Program.Trace(err.ToString());
            MessageBox.Show("Не удалось открыть WebView2. Проверьте установку Microsoft Edge WebView2 Runtime.");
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

                break;
            }
            case "ready":
                JsonNode? initial=File.Exists(Program.ProfileFile)?JsonNode.Parse(File.ReadAllText(Program.ProfileFile)):null;
                Post(new {kind="init",data=initial,home=!Program.Test});break;
            case "status":Notify(body?.ToString()??"");break;
            case "export":Export();break;
            case "import":Import();break;
            case "cache":_=CacheCourse();break;
            case "folder":Launch(Program.Shelf);break;
            case "ask":_=Ask(body?.ToString()??"");break;
            case "profile":
                var next=body!.AsObject();
                if(next["version"]?.GetValue<int>()!=1 || next["lessons"] is not JsonObject || next["track"] is not JsonObject)return;
                profile=next;
                Program.Store(Program.ProfileFile,profile.ToJsonString());
                if(!ready){
                    ready=true;
                    if(Program.Test)_=Smoke();
                }
                break;
            case "active":
                active=body!["id"]!.ToString();break;
            case "open":OpenItem(body!.ToString());break;
            case "key":if(body?.ToString()=="s")Export();break;
            case "find":Post(new {kind="search",data=body?.ToString()});break;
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
    void Import(){
        if(!ready)return;
        var dialog=new OpenFileDialog{Filter="OlympRadar JSON|*.json"};
        if(dialog.ShowDialog()!=true)return;
        try{
            if(new FileInfo(dialog.FileName).Length>8000000)throw new InvalidDataException();
            var doc=JsonNode.Parse(File.ReadAllText(dialog.FileName))!.AsObject();
            if(MessageBox.Show("Заменить профиль? Предыдущая версия сохранится в previous.json.","Импорт",MessageBoxButton.YesNo)!=MessageBoxResult.Yes)return;
            File.Copy(Program.ProfileFile,Path.Combine(Program.Root,"previous.json"),true);
            Post(new {kind="import",data=doc});
        }catch{Notify("Не удалось прочитать JSON");}
    }
    void Export(){
        if(!ready)return;
        var file=new SaveFileDialog{Filter="OlympRadar JSON|*.json",FileName="OlympRadar.json"};
        if(file.ShowDialog()!=true)return;
        try{Program.Store(file.FileName,profile.ToJsonString());Notify("Профиль сохранён");}
        catch{Notify("Проверьте доступ к файлу");}
    }
    static bool Secure(string url)=>Uri.TryCreate(url,UriKind.Absolute,out var u)&&u.Scheme=="https"&&u.IsDefaultPort&&u.UserInfo=="";
    void Launch(string path){
        try{Process.Start(new ProcessStartInfo(path){UseShellExecute=true});}
        catch{Notify("Не удалось открыть источник");}
    }
    async Task CacheCourse(){
        try{
            int count=0;long bytes=0;
            foreach(var m in items.Values.Where(x=>x["download"]?.GetValue<bool>()==true && x["license"]!=null).ToList()){
                var url=m["url"]!.ToString();
                var ext=Path.GetExtension(url.Split('?')[0]).ToLowerInvariant();
                if(ext!=".pdf"&&ext!=".mp4")continue;
                var name=m["id"]!.ToString();
                if(!System.Text.RegularExpressions.Regex.IsMatch(name,"^[a-zA-Z0-9_-]+$"))continue;
                var dest=Path.Combine(Program.Shelf,name+ext);
                Notify("↓ "+m["title"]);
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
            Notify($"Сохранено {count} · {bytes/1024:N0} КБ");
        }catch{Notify("Не удалось сохранить курс");}
    }
    async Task Ask(string question){
        if(question.Length==0)return;
        string context=items.TryGetValue(active,out var m)?m["title"]+" — "+m["desc"]:"OlympRadar";
        Post(new {kind="reply",data="Поиск модели…"});
        try{
            var tags=await http.GetFromJsonAsync<JsonObject>("http://127.0.0.1:11434/api/tags");
            var model=tags!["models"]!.AsArray().Where(a=>!System.Text.RegularExpressions.Regex.IsMatch(a!["name"]!.ToString(),"embed|rerank|bge-m3|multilingual-e5",System.Text.RegularExpressions.RegexOptions.IgnoreCase)).OrderBy(a=>a!["size"]!.GetValue<long>()).First()!["name"]!.ToString();
            Post(new {kind="reply",data=model+" · Генерация…"});
            using var res=await http.PostAsJsonAsync("http://127.0.0.1:11434/api/generate",new {model,stream=false,prompt="Объясни по-русски. Урок: "+context+"\n"+question});
            res.EnsureSuccessStatusCode();
            Post(new {kind="reply",data=(await res.Content.ReadFromJsonAsync<JsonObject>())!["response"]!.ToString()});
        }catch{
            Post(new {kind="reply",data="Ollama недоступна. Ниже показаны материалы из каталога."});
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
            Post(new {kind="note",id="orp-market",data="Рынок"});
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
