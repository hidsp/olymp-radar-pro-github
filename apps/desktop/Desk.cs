using Microsoft.Web.WebView2.Wpf;
using System.Windows;
using System.Windows.Media;
using System.Text.Json.Nodes;

namespace OlympRadar;
internal sealed partial class Desk : Window
{
    readonly Dictionary<string,JsonObject> items;
    readonly Dictionary<string,string> labels;
    readonly WebView2 pane=new();
    JsonObject profile=new();
    string active="orp-market";
    bool ready;
    public Desk(JsonObject db){
        items=db["items"]!.AsArray().Select(x=>x!.AsObject()).ToDictionary(x=>x["id"]!.ToString());
        labels=db["subjects"]!.AsArray().ToDictionary(x=>x!["id"]!.ToString(),x=>x!["label"]!.ToString());
        Title="OlympRadar Pro";
        Width=1420;Height=906;MinWidth=860;MinHeight=570;
        WindowStartupLocation=WindowStartupLocation.CenterScreen;
        Background=Brushes.WhiteSmoke;
        if(SystemParameters.WorkArea.Width<1450)WindowState=WindowState.Maximized;
        Content=pane;
        Loaded+=async (_,_)=>await Initialize();
        Closed+=(_,_)=>pane.Dispose();
    }
    void ShowPage(string key)=>Post(new {kind="show",data=key});
    void OpenItem(string id){if(items.ContainsKey(id))Post(new {kind="select",data=id});}
    void Notify(string message)=>Post(new {kind="notice",data=message});
}
