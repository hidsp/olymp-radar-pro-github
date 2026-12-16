using Microsoft.Web.WebView2.Wpf;
using System.Windows;
using System.Windows.Input;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;
using System.Text.Json.Nodes;
using System.IO;
using System.Net.Http;
using System.Net.Http.Json;

namespace OlympRadar;

internal sealed partial class Desk : Window
{
    readonly JsonObject data;
    readonly Dictionary<string,JsonObject> items;
    readonly Dictionary<string,string> labels;
    readonly WebView2 pane=new();
    readonly Grid layout=new();
    readonly StackPanel menu=new(), details=new();
    readonly TextBox query=Box("Ctrl+K   ·   поиск"), note=Box("Конспект занятия",true), prompt=Box("Вопрос по теме",true);
    readonly TextBlock status=Label("Открываем библиотеку",12,"#abb2c4"), title=Label("Занятие",15),
        stats=Label("",12,"#abb2c4"), reply=Label("",13,"#dae3ff"), time=Label("00:00",21,"#a4baff");
    readonly ListBox results=new(){BorderThickness=new(0),Background=Brushes.Transparent,HorizontalContentAlignment=HorizontalAlignment.Stretch};
    readonly DispatcherTimer timer=new(){Interval=TimeSpan.FromSeconds(1)};
    JsonObject profile=new();
    string active="orp-market", filter="Все";
    bool ready, updating, loadingList;
    int seconds;
    static SolidColorBrush ColorOf(string hex)=>(SolidColorBrush)new BrushConverter().ConvertFromString(hex)!;
    static TextBlock Label(string s,double size=14,string ink="#f1f3fc")=>new(){
        Text=s, TextWrapping=TextWrapping.Wrap, Foreground=ColorOf(ink),FontSize=size,Margin=new(4,5,4,5)
    };
    static TextBox Box(string hint,bool multiline=false)=>new(){
        ToolTip=hint,Foreground=ColorOf("#f1f3fe"),Background=ColorOf("#1c1e26"),CaretBrush=Brushes.White,
        BorderBrush=ColorOf("#363947"),Padding=new(9,8,9,8),Margin=new(1,6,1,7),FontSize=14,
        TextWrapping=multiline?TextWrapping.Wrap:TextWrapping.NoWrap,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,
        MaxLength=multiline?100000:200,AcceptsReturn=multiline,Height=multiline?135:39
    };
    static Button ActionButton(string caption,Action run,bool primary=false)
    {
        var b=new Button{Content=caption,Foreground=ColorOf(primary?"#10162a":"#d7ddf0"),
            Background=ColorOf(primary?"#a4baff":"#262934"),BorderThickness=new(0),Cursor=Cursors.Hand,
            HorizontalContentAlignment=HorizontalAlignment.Left, Padding=new(10,8,10,8),Margin=new(2,3,2,3),FontSize=13};
        b.Click+=(_,_)=>run();
        return b;
    }
    static Border Panel(UIElement child,string color,int space=12)=>new(){
        Child=child,Background=ColorOf(color),Padding=new(space),BorderThickness=new(0,0,1,0),BorderBrush=ColorOf("#343743")
    };
    static ScrollViewer Scroll(UIElement child)=>new(){Content=child,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
    static void Add(Grid g,UIElement child,int column,int row=0){Grid.SetColumn(child,column);Grid.SetRow(child,row);g.Children.Add(child);}
    static void Top(DockPanel p,UIElement child){DockPanel.SetDock(child,Dock.Top);p.Children.Add(child);}
    public Desk(JsonObject db)
    {
        data=db;
        items=db["items"]!.AsArray().Select(x=>x!.AsObject()).ToDictionary(x=>x["id"]!.ToString());
        labels=db["subjects"]!.AsArray().ToDictionary(x=>x!["id"]!.ToString(),x=>x!["label"]!.ToString());
        Title="OlympRadar Pro    /    Учебная студия";
        Width=1440;Height=900;MinWidth=980;MinHeight=580;WindowStartupLocation=WindowStartupLocation.CenterScreen;
        Background=ColorOf("#181a20");FontFamily=new FontFamily("Segoe UI");
        if(SystemParameters.WorkArea.Width<1480)WindowState=WindowState.Maximized;
        foreach(var w in new[]{183,282,-1,283})layout.ColumnDefinitions.Add(new ColumnDefinition{Width=w<0?new GridLength(1,GridUnitType.Star):new GridLength(w)});
        Content=layout;
        menu.Children.Add(Label("◈  OlympRadar",19,"#c0ccff"));
        menu.Children.Add(Label("РАБОЧЕЕ МЕСТО",11,"#8b94ad"));
        foreach(var (label,key) in new[]{("Занятие","read"),("Решать задачи","tasks"),("План подготовки","plan"),("Сезон","season"),("Библиотека","library"),("Мой прогресс","profile")})
            menu.Children.Add(ActionButton(label,()=>ShowPage(key)));
        menu.Children.Add(Label("ПЕРЕНОС",11,"#8b94ad"));
        menu.Children.Add(ActionButton("Импорт JSON",Import));
        menu.Children.Add(ActionButton("Экспорт     Ctrl+S",Export));
        menu.Children.Add(Label("ФОКУС",11,"#8b94ad"));
        menu.Children.Add(time);
        menu.Children.Add(ActionButton("Старт / пауза",()=>{if(timer.IsEnabled)timer.Stop();else timer.Start();}));
        timer.Tick+=(_,_)=>time.Text=TimeSpan.FromSeconds(++seconds).ToString(@"hh\:mm\:ss");
        menu.Children.Add(ActionButton("Свернуть каталог",ToggleList));
        menu.Children.Add(status);
        Add(layout,Panel(Scroll(menu),"#101116",10),0);
        var library=new DockPanel();
        Top(library,Label("Каталог",20));
        Top(library,Label("Поиск по теме     Ctrl+K",12,"#a9b5cf"));
        Top(library,query);
        query.TextChanged+=(_,_)=>Refresh();
        query.PreviewKeyDown+=(_,e)=>{if(e.Key==Key.Enter && results.Items.Count>0){results.SelectedIndex=0;e.Handled=true;}};
        var filters=new WrapPanel();
        foreach(var f in new[]{"Все","Трек","Офлайн","Недавние","Олимпиады"})
            filters.Children.Add(ActionButton(f,()=>{filter=f;Refresh();}));
        Top(library,filters);Top(library,stats);
        ScrollViewer.SetHorizontalScrollBarVisibility(results,ScrollBarVisibility.Disabled);
        results.SelectionChanged+=(_,_)=>{if(!loadingList && results.SelectedItem is ListBoxItem r)OpenItem((string)r.Tag);};
        library.Children.Add(results);
        Add(layout,Panel(library,"#171920",9),1);
        var center=new DockPanel();
        var tools=new WrapPanel{Margin=new(9,6,6,7)};
        tools.Children.Add(ActionButton("Урок + задачи    Ctrl+J",()=>KeyCommand("j"),true));
        tools.Children.Add(ActionButton("В трек / убрать    Ctrl+B",()=>KeyCommand("b")));
        tools.Children.Add(ActionButton("Конспект",ToggleNotes));
        Top(center,tools);center.Children.Add(pane);
        Add(layout,Panel(center,"#181a20",0),2);
        details.Children.Add(Label("КОНСПЕКТ",11,"#9ea9c2"));details.Children.Add(title);
        note.Height=205;details.Children.Add(note);
        note.TextChanged+=(_,_)=>{if(!updating && ready)Post(new {kind="note",id=active,data=note.Text});};
        details.Children.Add(ActionButton("Сохранить курс на диск",()=>_=CacheCourse()));
        details.Children.Add(ActionButton("Открыть папку",()=>Launch(Program.Shelf)));
        details.Children.Add(Label("Локальный Ollama",17));
        details.Children.Add(Label("Вопрос и описание урока обрабатываются локально.",12,"#a8b1ce"));
        prompt.Height=80;details.Children.Add(prompt);
        details.Children.Add(ActionButton("Разобрать тему",()=>_=Ask(),true));
        details.Children.Add(reply);
        Add(layout,Panel(Scroll(details),"#14161d"),3);
        PreviewKeyDown+=(_,e)=>{
            if(Keyboard.Modifiers!=ModifierKeys.Control)return;
            var cmd=e.Key.ToString().ToLowerInvariant();
            if(cmd is "k" or "j" or "b" or "s"){e.Handled=true;KeyCommand(cmd);}
        };
        Loaded+=async (_,_)=>await Initialize();
        Closed+=(_,_)=>pane.Dispose();
        Refresh();
    }
    void ToggleNotes()=>layout.ColumnDefinitions[3].Width=new(layout.ColumnDefinitions[3].ActualWidth>0?0:283);
    void ToggleList()=>layout.ColumnDefinitions[1].Width=new(layout.ColumnDefinitions[1].ActualWidth>0?0:282);
    void KeyCommand(string cmd){
        switch(cmd){
            case "k":layout.ColumnDefinitions[1].Width=new(282);query.Focus();query.SelectAll();break;
            case "s":Export();break;
            case "b":Post(new {kind="bookmark",data=active});break;
            case "j":layout.ColumnDefinitions[1].Width=new(0);layout.ColumnDefinitions[3].Width=new(0);ShowPage("read");Post(new {kind="split"});break;
        }
    }
    void Refresh()
    {
        loadingList=true;
        var q=query.Text.Trim();
        var visible=items.Values.Where(m=>{
            string id=m["id"]!.ToString(), url=m["url"]!.ToString();
            if(filter=="Офлайн"&&!url.StartsWith("/lessons/"))return false;
            if(filter=="Трек"&&profile["track"]?[id]==null)return false;
            if(filter=="Недавние"&&profile["visits"]?[id]==null)return false;
            if(filter=="Олимпиады"&&!m["formats"]!.AsArray().Any(f=>f!.ToString()=="olympiads"))return false;
            return Match(m,q);
        }).OrderByDescending(m=>filter=="Недавние"?profile["visits"]?[m["id"]!.ToString()]?.ToString() : m["download"]?.ToString()).ToList();
        int CountFormat(string name)=>items.Values.Count(m=>m["formats"] is JsonArray list && list.Any(v=>v?.ToString()==name));
        stats.Text=$"{filter}   ·   {visible.Count} из {items.Count}\nКурсы {CountFormat("courses")}   ·   Олимпиады {CountFormat("olympiads")}";
        results.Items.Clear();
        foreach(var m in visible.Take(55)){
            var stack=new StackPanel{Margin=new(5,9,5,9),MaxWidth=218};
            string id=m["id"]!.ToString();
            stack.Children.Add(Label(labels[m["subject"]!.ToString()]+(profile["track"]?[id]!=null?"    ★":""),11,"#94a9df"));
            stack.Children.Add(Label(m["title"]!.ToString(),14));
            results.Items.Add(new ListBoxItem{Tag=id,Content=Panel(stack,"#20232c",2),Padding=new(1),Margin=new(0,0,0,3)});
        }
        if(visible.Count>55)results.Items.Add(ActionButton("Показать ещё",()=>ShowMore(visible.Skip(55).ToList())));
        loadingList=false;
    }
    void ShowMore(List<JsonObject> rows){
        results.Items.RemoveAt(results.Items.Count-1);
        foreach(var m in rows.Take(55))results.Items.Add(new ListBoxItem{Tag=m["id"]!.ToString(),Content=Panel(Label(m["title"]!.ToString()),"#20232c",8),MaxWidth=226});
        if(rows.Count>55)results.Items.Add(ActionButton("Показать ещё",()=>ShowMore(rows.Skip(55).ToList())));
    }
    bool Match(JsonObject m,string q)=>q.Length==0 || string.Join(" ",new[]{m["title"]?.ToString(),m["desc"]?.ToString(),m["org"]?.ToString(),labels[m["subject"]!.ToString()]}).Contains(q,StringComparison.OrdinalIgnoreCase);
    void ShowPage(string key)=>Post(new {kind="show",data=key});
    void OpenItem(string id){if(items.ContainsKey(id))Post(new {kind="select",data=id});}
}
