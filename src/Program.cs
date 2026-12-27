using System;
using System.Reflection;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.IO;
using System.Net;
using System.Text;
using System.Drawing;
using System.Security.Cryptography;
using System.Threading;
using System.Windows.Forms;
using System.Collections.Generic;

[assembly: AssemblyVersion("2.1.2.0")]
[assembly: AssemblyFileVersion("2.1.2.0")]
[assembly: AssemblyTitle("AlAPI Hub")]
[assembly: AssemblyProduct("AlAPI Hub for Windows")]
[assembly: ComVisible(false)]

namespace AlApi {
    [ComVisible(true),Guid("EC9045EE-CB0F-41EB-9501-73B89E78222D"),InterfaceType(ComInterfaceType.InterfaceIsIDispatch)]
    public interface IDesktop {
        [DispId(1)] string Call(string command,string data);
    }
    [ComVisible(true),ClassInterface(ClassInterfaceType.None),ComDefaultInterface(typeof(IDesktop))]
    public sealed class Desktop:IDesktop {
        readonly MainForm form;
        readonly Vault vault;
        readonly Gateway gateway;
        readonly Transport transport;
        internal Desktop(MainForm owner,string root){
            form=owner;vault=new Vault(root);gateway=new Gateway(form.Post);transport=new Transport(form.Post);
        }
        internal void Stop(){gateway.Dispose();}
        public string Call(string command,string data){
            Uri uri;
            switch(command){
                case "load":return vault.Read()??"!";
                case "save":return vault.Save(data)?"1":"0";
                case "start":return gateway.Start()?"1":"0";
                case "stop":gateway.Dispose();break;
                case "send":
                    var f=Json.Codec().Deserialize<Reply>(data);
                    return gateway.Send(f.id,f.text,f.last)?"1":"0";
                case "fetch":if(form.Testing)throw new InvalidOperationException();transport.Queue(data);break;
                case "clip":
                    try{if(!form.Testing)Clipboard.SetText(data);return "1";}catch{return "0";}
                case "open":
                    if(form.Testing||!Transport.ValidUrl(data,out uri))return "0";
                    try{Process.Start(new ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true});return "1";}catch{return "0";}
                case "hash":using(var sha=SHA256.Create())return Convert.ToBase64String(sha.ComputeHash(Encoding.UTF8.GetBytes(data)));
                case "minimize":form.BeginInvoke(new Action(()=>form.WindowState=FormWindowState.Minimized));break;
                case "install":if(!form.Testing)form.BeginInvoke(new Action(form.Install));break;
                case "mode":return form.Testing?"test":Program.Installed?"installed":"portable";
                case "ready":form.BeginInvoke(new Action(form.Ready));break;
                case "test":if(form.Testing)form.BeginInvoke(new Action(()=>form.TestResult(data)));break;
            }
            return "";
        }
        public sealed class Reply{public string id{get;set;} public string text{get;set;}public bool last{get;set;}}
    }

    internal sealed class MainForm:Form {
        internal readonly bool Testing;
        readonly Desktop host;
        readonly string profile;
        readonly NotifyIcon tray;
        readonly System.Windows.Forms.Timer watchdog=new System.Windows.Forms.Timer{Interval=30000};
        readonly System.Windows.Forms.Timer tick=new System.Windows.Forms.Timer{Interval=60000};
        readonly SemaphoreSlim backlog=new SemaphoreSlim(96);
        WebView web;
        volatile bool closing;
        bool ready;
        internal MainForm(string root,bool test) {
            Testing=test;profile=Path.Combine(root,"WebView");
            Text="AlAPI Hub   ·   2.1.2";MinimumSize=new Size(800,560);
            Rectangle bounds=Screen.PrimaryScreen.WorkingArea;
            Size=new Size(Math.Min(1400,bounds.Width-44),Math.Min(930,bounds.Height-56));
            StartPosition=FormStartPosition.CenterScreen;
            BackColor=Color.FromArgb(246,246,251);Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            tray=new NotifyIcon{Text="AlAPI Hub",Icon=Icon};
            tray.DoubleClick+=(s,e)=>RestoreWindow();
            var menu=new ContextMenuStrip();
            menu.Items.Add("打开 AlAPI Hub",null,(s,e)=>RestoreWindow());
            menu.Items.Add("退出并停止网关",null,(s,e)=>Close());
            tray.ContextMenuStrip=menu;
            if(Testing){Opacity=0;ShowInTaskbar=false;Environment.ExitCode=2;}
            host=new Desktop(this,root);
            watchdog.Tick+=(s,e)=>Fail(new TimeoutException());
            tick.Tick+=(s,e)=>{if(ready)Post(new{type="resume"});};
            Shown+=Begin;
            Resize+=(s,e)=>{
                if(web!=null)web.Resize();
                if(!Testing&&WindowState==FormWindowState.Minimized){tray.Visible=true;Hide();}
            };
            Activated+=(s,e)=>{if(ready&&!Testing)Post(new{type="focus"});};
            FormClosing+=(s,e)=>{
                closing=true;watchdog.Stop();tick.Stop();
                tray.Visible=false;tray.Dispose();host.Stop();
                if(web!=null)web.Dispose();
            };
        }
        void RestoreWindow(){Show();WindowState=FormWindowState.Normal;Activate();tray.Visible=false;}
        internal void Install(){
            if(Program.Installed)return;
            const string title="安装 AlAPI Hub";
            if(MessageBox.Show(this,"将程序复制到当前用户的本地应用目录，并创建桌面快捷方式。下次请从桌面启动。继续安装吗？",title,MessageBoxButtons.OKCancel)!=DialogResult.OK)return;
            try{Program.Install();MessageBox.Show(this,"已安装。账号资料和当前窗口共用同一份本机加密存储。",title);}
            catch{MessageBox.Show(this,"无法安装。请确认目标文件和桌面快捷方式没有被其他程序占用。仍可直接使用当前版本。",title);}
        }
        void Begin(object sender,EventArgs args){
            try{
                string html;
                using(var reader=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("desktop.html"),Encoding.UTF8))html=reader.ReadToEnd();
                web=new WebView(this,host,html,Fail);watchdog.Start();web.Start(profile);
            }catch(Exception ex){Fail(ex);}
        }
        internal void Ready(){
            ready=true;
            if(Testing){Post(new{type="smoke"});return;}
            watchdog.Stop();tick.Start();
        }
        internal void TestResult(string result){
            if(!Testing||closing)return;
            Console.WriteLine(result=="ok"?"PASS WebView2, desktop bridge, UI, encrypted save and restore":"FAIL desktop bridge or UI "+result);
            Environment.ExitCode=result=="ok"?0:3;Close();
        }
        void Fail(Exception e) {
            if(closing)return;
            watchdog.Stop();
            BeginInvoke(new Action(()=>{
                if(closing)return;
                if(Testing)Console.Error.WriteLine("FAIL "+e.GetType().Name+" "+e.HResult.ToString("X"));
                else MessageBox.Show(this,"桌面界面启动失败。请检查 Microsoft Edge WebView2 Runtime x64 和本机存储权限。\n错误代码 "+e.HResult.ToString("X"),"AlAPI Hub");
                Environment.ExitCode=1;Close();
            }));
        }
        internal void Post(object value){
            if(closing)return;
            string json=Json.Write(value);
            if(!InvokeRequired){if(web!=null)web.Post(json);return;}
            while(!backlog.Wait(250))if(closing)return;
            try{
                BeginInvoke(new Action(()=>{
                    try{if(!closing&&web!=null)web.Post(json);}catch(Exception e){Fail(e);}
                    finally{backlog.Release();}
                }));
            }catch(InvalidOperationException){backlog.Release();}
        }
    }
    internal static class Program {
        static readonly string Local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        static readonly string Target=Path.Combine(Local,"Programs","AlAPI Hub","AlAPIHub.exe");
        internal static bool Installed { get{return String.Equals(Application.ExecutablePath,Target,StringComparison.OrdinalIgnoreCase);} }
        [DllImport("user32.dll")]static extern bool SetProcessDPIAware();
        internal static void Install(){
            string folder=Path.GetDirectoryName(Target);
            Directory.CreateDirectory(folder);
            if((new DirectoryInfo(folder).Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException();
            string shortcut=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"AlAPI Hub.lnk");
            dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            dynamic link=shell.CreateShortcut(shortcut);
            if(File.Exists(shortcut)&&!String.Equals((string)link.TargetPath,Target,StringComparison.OrdinalIgnoreCase))throw new IOException();
            string copy=Target+"."+Guid.NewGuid().ToString("N")+".tmp";
            try{
                File.Copy(Application.ExecutablePath,copy,false);
                if(File.Exists(Target)){
                    var existing=FileVersionInfo.GetVersionInfo(Target);
                    if(existing.ProductName!="AlAPI Hub for Windows"||new Version(existing.FileVersion)>Assembly.GetExecutingAssembly().GetName().Version)throw new IOException();
                    File.Replace(copy,Target,null);
                }else File.Move(copy,Target);
            }finally{if(File.Exists(copy))File.Delete(copy);}
            link.TargetPath=Target;link.WorkingDirectory=folder;link.Arguments="";link.IconLocation=Target+",0";link.Save();
        }
        [STAThread] static void Main(string[] args){
            bool test=args.Length==1&&args[0]=="--self-test";bool first;
            string name=@"Local\AlApiHub.Desktop."+(test?Guid.NewGuid().ToString("N"):System.Security.Principal.WindowsIdentity.GetCurrent().User.Value);
            using(var mutex=new Mutex(true,name,out first)){
                if(!first){MessageBox.Show("AlAPI Hub 已经在运行。请检查任务栏或系统托盘。","AlAPI Hub");return;}
                SetProcessDPIAware();Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
                ServicePointManager.SecurityProtocol=(SecurityProtocolType)0;
                ServicePointManager.DefaultConnectionLimit=32;ServicePointManager.Expect100Continue=false;
                string root=test?Path.Combine(Environment.CurrentDirectory,"out","SelfTests","AlApiTest-"+Guid.NewGuid().ToString("N")):Path.Combine(Local,"AlAPIHub","Desktop");
                try{Application.Run(new MainForm(root,test));}
                catch(Exception ex){
                    Environment.ExitCode=1;
                    if(test)Console.Error.WriteLine("FAIL "+ex.GetType().Name);
                    else MessageBox.Show("启动失败，请核对当前 Windows 用户的文件访问权限。","AlAPI Hub");
                }
            }
        }
    }
}
