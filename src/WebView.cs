using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Collections.Generic;

namespace AlApi {
    // Only the fixed Win32 ICoreWebView2 base interfaces are used here.
    [ComVisible(true),Guid("4E8A3389-C9D8-4BD2-B6B5-124FEE6CC14D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IEnvironmentDone { [PreserveSig] int EnvironmentDone(int result, IntPtr environment); }
    [ComVisible(true),Guid("6C4819F3-C9B7-4260-8127-C9F5BDE7F68C"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IControllerDone { [PreserveSig] int ControllerDone(int result, IntPtr controller); }
    [ComVisible(true),Guid("9ADBE429-F36D-432B-9DDC-F8881FBD76E3"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface INavigation { [PreserveSig] int OnNavigation(IntPtr sender, IntPtr args); }
    [ComVisible(true),Guid("D4C185FE-C81C-4989-97AF-2D3FA7AB5651"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface INewWindow { [PreserveSig] int NewWindow(IntPtr sender, IntPtr args); }

    [ComVisible(true),ClassInterface(ClassInterfaceType.None)]
    public sealed class WebView : IEnvironmentDone,IControllerDone,INavigation,INewWindow,IDisposable {
        [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
        static extern IntPtr LoadLibraryEx(string path,IntPtr file,uint flags);
        [DllImport("kernel32.dll", CharSet=CharSet.Ansi, ExactSpelling=true)]
        static extern IntPtr GetProcAddress(IntPtr dll,string name);
        [StructLayout(LayoutKind.Sequential)]
        struct Rect { public int left,top,right,bottom; }
        delegate int CreateEnv(int checkRunning,int runtime,[MarshalAs(UnmanagedType.LPWStr)] string profile,IntPtr options,IEnvironmentDone done);
        delegate int MakeController(IntPtr self,IntPtr hwnd,IControllerDone done);
        delegate int PutInt(IntPtr self,int value);
        delegate int PutBounds(IntPtr self,Rect value);
        delegate int GetObject(IntPtr self,out IntPtr obj);
        delegate int Simple(IntPtr self);
        delegate int Register(IntPtr self,IntPtr handler,out long token);
        delegate int PutString(IntPtr self,[MarshalAs(UnmanagedType.LPWStr)] string text);
        delegate int AddBridge(IntPtr self,[MarshalAs(UnmanagedType.LPWStr)] string name,IntPtr variant);
        [DllImport("oleaut32.dll")] static extern int VariantClear(IntPtr v);

        readonly Form parent;
        readonly object bridge;
        readonly string document;
        readonly Action<Exception> fail;
        IntPtr controller,core;
        bool first=true,closed;
        public WebView(Form form,object host,string markup,Action<Exception> onError) {
            parent=form;bridge=host;document=markup;fail=onError;
        }
        static T Slot<T>(IntPtr self,int slot) where T:class {
            if(self==IntPtr.Zero)throw new ObjectDisposedException("WebView");
            IntPtr ptr=Marshal.ReadIntPtr(Marshal.ReadIntPtr(self),slot*IntPtr.Size);
            return Marshal.GetDelegateForFunctionPointer(ptr,typeof(T)) as T;
        }
        static void Check(int hr) { if(hr<0)Marshal.ThrowExceptionForHR(hr); }
        static string FindRuntime() {
            string[] folders={Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
                Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)};
            foreach(string folder in folders) {
                string root=Path.Combine(folder,"Microsoft","EdgeWebView","Application");
                if(!Directory.Exists(root))continue;
                Version v;
                foreach(string dir in Directory.GetDirectories(root).Where(d=>Version.TryParse(Path.GetFileName(d),out v)).OrderByDescending(d=>Version.Parse(Path.GetFileName(d)))) {
                    string file=Path.Combine(dir,"EBWebView","x64","EmbeddedBrowserWebView.dll");
                    if(File.Exists(file)&&File.Exists(Path.Combine(dir,"msedgewebview2.exe")))return file;
                }
            }
            throw new FileNotFoundException("Microsoft Edge WebView2 Runtime x64");
        }
        public void Start(string profile) {
            // Use only the installed Evergreen runtime, never the current working directory.
            string path=FindRuntime();
            IntPtr dll=LoadLibraryEx(path,IntPtr.Zero,0x1100);
            if(dll==IntPtr.Zero)throw new System.ComponentModel.Win32Exception();
            IntPtr fn=GetProcAddress(dll,"CreateWebViewEnvironmentWithOptionsInternal");
            if(fn==IntPtr.Zero)throw new MissingMethodException();
            var start=(CreateEnv)Marshal.GetDelegateForFunctionPointer(fn,typeof(CreateEnv));
            Check(start(1,0,profile,IntPtr.Zero,this));
        }
        public int EnvironmentDone(int result, IntPtr e) {
            if(closed)return 0;
            try{Check(result); Check(Slot<MakeController>(e,3)(e,parent.Handle,this));}
            catch(Exception ex){fail(ex);}
            return 0;
        }
        void Listen(int slot,Type type) {
            IntPtr callback=Marshal.GetComInterfaceForObject(this,type);
            try {long t;Check(Slot<Register>(core,slot)(core,callback,out t));}
            finally{Marshal.Release(callback);}
        }
        public int ControllerDone(int result,IntPtr c) {
            if(closed)return 0;
            try {
                Check(result);if(c==IntPtr.Zero)throw new InvalidOperationException();
                Marshal.AddRef(c);controller=c;
                Check(Slot<GetObject>(c,25)(c,out core)); // get_CoreWebView2
                Resize();
                Check(Slot<PutInt>(c,4)(c,1));
                IntPtr settings;
                Check(Slot<GetObject>(core,3)(core,out settings));
                try {
                    foreach(int slot in new[]{8,10,12,14})Check(Slot<PutInt>(settings,slot)(settings,0));
                } finally {Marshal.Release(settings);}
                Listen(7,typeof(INavigation));
                Listen(44,typeof(INewWindow));
                IntPtr value=Marshal.AllocCoTaskMem(24);
                try {
                    Marshal.GetNativeVariantForObject(new DispatchWrapper(bridge),value);
                    try {Check(Slot<AddBridge>(core,49)(core,"desktop",value));}
                    finally {VariantClear(value);}
                } finally {Marshal.FreeCoTaskMem(value);}
                Check(Slot<PutString>(core,6)(core,document)); // NavigateToString
            } catch(Exception ex){fail(ex);}
            return 0;
        }
        public int OnNavigation(IntPtr sender,IntPtr args) {
            if(first){first=false;return 0;}
            return Slot<PutInt>(args,8)(args,1); // put_Cancel
        }
        public int NewWindow(IntPtr sender,IntPtr args) {
            return Slot<PutInt>(args,6)(args,1); // put_Handled
        }
        public void Resize(){
            if(controller==IntPtr.Zero||closed)return;
            Size s=parent.ClientSize;
            if(s.Width>0&&s.Height>0)Slot<PutBounds>(controller,6)(controller,new Rect{right=s.Width,bottom=s.Height});
        }
        public void Post(string json) {
            if(!closed&&core!=IntPtr.Zero)Check(Slot<PutString>(core,32)(core,json));
        }
        public void Dispose(){
            if(closed)return;closed=true;
            if(controller!=IntPtr.Zero){Slot<Simple>(controller,24)(controller);Marshal.Release(controller);}
            if(core!=IntPtr.Zero)Marshal.Release(core);
        }
    }
}
