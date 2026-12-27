using System;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Collections.Generic;

namespace AlApi {
    internal static class Json {
        internal static JavaScriptSerializer Codec(){return new JavaScriptSerializer{MaxJsonLength=32*1024*1024, RecursionLimit=64};}
        internal static string Write(object value){return Codec().Serialize(value);}
    }
    internal sealed class Vault {
        readonly string file;
        bool locked;
        internal Vault(string directory){Directory.CreateDirectory(directory);file=Path.Combine(directory,"accounts.dat");}
        internal string Read(){
            try{
                byte[] cipher;
                try{cipher=File.ReadAllBytes(file);}catch(FileNotFoundException){return "";}
                byte[] raw=ProtectedData.Unprotect(cipher,null,DataProtectionScope.CurrentUser);
                try{return new UTF8Encoding(false,true).GetString(raw);}
                finally{Array.Clear(raw,0,raw.Length);}
            }catch{locked=true;return null;}
        }
        internal bool Save(string value){
            if(locked||String.IsNullOrWhiteSpace(value)||value.Length>32000000)return false;
            string tmp=file+"."+Guid.NewGuid().ToString("N")+".tmp";
            try{
                byte[] raw=Encoding.UTF8.GetBytes(value),cipher;
                try{cipher=ProtectedData.Protect(raw,null,DataProtectionScope.CurrentUser);}
                finally{Array.Clear(raw,0,raw.Length);}
                using(var f=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                    f.Write(cipher,0,cipher.Length);f.Flush(true);
                }
                if(File.Exists(file))File.Replace(tmp,file,null);else File.Move(tmp,file);
                return true;
            }catch{return false;}
            finally{try{if(File.Exists(tmp))File.Delete(tmp);}catch{}}
        }
    }
    internal sealed class Transport {
        public sealed class Call {
            public string id{get;set;} public string url{get;set;} public string auth{get;set;}
            public string method{get;set;} public string body{get;set;} public string uid{get;set;}
            public string uidType{get;set;} public int timeout{get;set;} public bool fresh{get;set;}
        }
        readonly Action<object> post;
        readonly SemaphoreSlim slots=new SemaphoreSlim(20);
        internal Transport(Action<object> deliver){post=deliver;}
        internal static bool ValidUrl(string url,out Uri uri){
            return Uri.TryCreate(url,UriKind.Absolute,out uri)&&uri.Scheme==Uri.UriSchemeHttps&&
                uri.UserInfo.Length==0&&uri.Fragment.Length==0&&!uri.IsLoopback&&!url.Contains("\\")&&
                !url.Contains("\r")&&!url.Contains("\n");
        }
        internal static string Category(Exception ex){
            for(Exception x=ex;x!=null;x=x.InnerException){
                if(x is AuthenticationException)return "SSLHandshakeException";
                var err=x as WebException;
                if(err!=null)switch(err.Status){
                    case WebExceptionStatus.NameResolutionFailure: case WebExceptionStatus.ProxyNameResolutionFailure:return "UnknownHostException";
                    case WebExceptionStatus.TrustFailure:case WebExceptionStatus.SecureChannelFailure:return "SSLHandshakeException";
                    case WebExceptionStatus.ConnectFailure:return "ConnectException";
                    case WebExceptionStatus.Timeout:return "SocketTimeoutException";
                    case WebExceptionStatus.ConnectionClosed:case WebExceptionStatus.ReceiveFailure:case WebExceptionStatus.SendFailure:return "SocketException";
                    case WebExceptionStatus.ServerProtocolViolation:return "ProtocolException";
                }
                var se=x as System.Net.Sockets.SocketException;
                if(se!=null&&se.SocketErrorCode==System.Net.Sockets.SocketError.TimedOut)return "SocketTimeoutException";
            }
            return ex is InvalidDataException?"ProtocolException":"ConnectionError";
        }
        internal void Queue(string payload){
            Call req=Json.Codec().Deserialize<Call>(payload);
            if(req==null||String.IsNullOrEmpty(req.id))throw new ArgumentException();
            Task.Run(async delegate {
                if(!await slots.WaitAsync(8000).ConfigureAwait(false)){
                    post(new{id=req.id,type="error",kind="SocketTimeoutException",stage="connect"});return;
                }
                try{Run(req);}finally{slots.Release();}
            });
        }
        void Run(Call r) {
            string id=r.id,stage="setup";
            try{
                Uri uri;
                if(!ValidUrl(r.url,out uri)||(r.method!="GET"&&r.method!="POST"))throw new ArgumentException();
                var req=(HttpWebRequest)WebRequest.Create(uri);
                req.AllowAutoRedirect=false;req.UseDefaultCredentials=false;req.KeepAlive=!r.fresh;req.Method=r.method;
                req.AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate;
                req.Timeout=req.ReadWriteTimeout=Math.Max(3000,Math.Min(180000,r.timeout));
                req.UserAgent="AlAPI-Hub/2.1.2 (Windows x64)";
                req.Accept=r.method=="GET"?"application/json":"application/json, text/event-stream";
                if(!String.IsNullOrEmpty(r.auth))req.Headers[HttpRequestHeader.Authorization]=r.auth;
                if(!String.IsNullOrEmpty(r.uid))req.Headers[r.uidType=="dmx"?"Dmx-Api-User":"New-Api-User"]=r.uid;
                stage="connect";
                if(r.method=="POST") {
                    byte[] data=Encoding.UTF8.GetBytes(r.body??"");req.ContentType="application/json";req.ContentLength=data.Length;
                    if(data.Length!=0)using(var output=req.GetRequestStream())output.Write(data,0,data.Length);
                }
                HttpWebResponse resp;
                try{resp=(HttpWebResponse)req.GetResponse();}
                catch(WebException e){resp=e.Response as HttpWebResponse;if(resp==null)throw;}
                using(resp){
                    int code=(int)resp.StatusCode;
                    post(new{id,type="status",code,mime=resp.ContentType,retryAfter=resp.Headers["Retry-After"]??""});
                    stage="read";
                    if(code<300||code>=400)using(var input=resp.GetResponseStream()){
                        byte[] buf=new byte[32768];int n,total=0;
                        while((n=input.Read(buf,0,buf.Length))>0){
                            post(new{id,type="data",data=Convert.ToBase64String(buf,0,n)});
                            if(code>=400&&(total+=n)>=32768)break;
                        }
                    }
                }
                post(new{id,type="end"});
            }catch(Exception ex){post(new{id,type="error",stage,kind=Category(ex)});}
        }
    }
}
