using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Text.Json.Nodes;
using System.Windows;

namespace OlympRadar;

internal static class Program
{
    internal static readonly bool Test = Environment.GetCommandLineArgs().Contains("--smoke");
    internal static readonly string Root = Test ? Path.Combine(Path.GetTempPath(), "OlympRadar-smoke-"+Guid.NewGuid()) :
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"OlympRadarPro");
    internal static readonly string ProfileFile = Path.Combine(Root,"profile.json");
    internal static readonly string Log = Path.Combine(Environment.CurrentDirectory, "smoke.log");
    internal static readonly string Content = Path.Combine(Root,"workspace",typeof(Program).Assembly.ManifestModule.ModuleVersionId.ToString("N"));
    internal static readonly string Shelf = Path.Combine(Root,"courses");
    internal static void Trace(string message) { if(Test) File.AppendAllText(Log,message+"\n"); }
    internal static void Store(string path,string raw)
    {
        var temp = path+".tmp";
        File.WriteAllText(temp,raw,new UTF8Encoding(false));
        File.Move(temp,path,true);
    }
    internal static JsonObject Load()
    {
        Directory.CreateDirectory(Shelf);
        if (!File.Exists(Path.Combine(Content,".ready")))
        {
            Directory.CreateDirectory(Content);
            using var stream=typeof(Program).Assembly.GetManifestResourceStream("Workspace.zip")!;
            ZipFile.ExtractToDirectory(stream,Content,true);
            File.WriteAllText(Path.Combine(Content,".ready"),"1");
        }
        var data=JsonNode.Parse(File.ReadAllText(Path.Combine(Content,"data","learning.json")))!.AsObject();
        if (data["items"]!.AsArray().Count<2) throw new InvalidDataException("Пустая база");
        return data;
    }
    [STAThread] public static int Main()
    {
        using var guard = new Mutex(true, Test ? Guid.NewGuid().ToString() : "Local\\OlympRadarPro.1",out var first);
        if(!first){ MessageBox.Show("Окно OlympRadar уже открыто."); return 0; }
        try {
            var app=new Application();
            app.DispatcherUnhandledException+=(_,e)=>{
                Trace(e.Exception.ToString());
                if(!Test)MessageBox.Show("Ошибка приложения. Данные находятся в "+Root);
                e.Handled=true;
                app.Shutdown(2);
            };
            return app.Run(new Desk(Load()));
        }catch(Exception e){
            Trace(e.ToString());
            if(!Test) MessageBox.Show("Не удалось запустить OlympRadar. "+e.Message);
            return 3;
        }
    }
}
