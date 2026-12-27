using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Collections.Concurrent;
using System.Threading;
using System.Threading.Tasks;
using System.Globalization;

namespace AlApi {
    // One HTTP/1.x request per loopback connection. Authentication and routing live in app/gateway.js.
    internal sealed class Gateway : IDisposable {
        const int MaxHeader=32768, MaxBody=4*1024*1024;
        static readonly Encoding Utf=new UTF8Encoding(false,true);
        readonly Action<object> post;
        readonly ConcurrentDictionary<string,Client> clients=new ConcurrentDictionary<string,Client>();
        readonly object gate=new object();
        TcpListener listener;
        sealed class Frame { internal string Data; internal bool End; }
        sealed class Client {
            internal TcpClient Socket;
            internal BlockingCollection<Frame> Replies=new BlockingCollection<Frame>(256);
            internal void Close(){Replies.CompleteAdding();Socket.Close();}
        }
        public Gateway(Action<object> deliver){post=deliver;}
        internal bool Start(){
            lock(gate){
                if(listener!=null)return true;
                var server=new TcpListener(IPAddress.Loopback,4174);
                try {
                    server.ExclusiveAddressUse=true;
                    server.Start(30);listener=server;
                    Task.Factory.StartNew(()=>Accept(server),TaskCreationOptions.LongRunning);
                    return true;
                } catch {server.Stop();listener=null;return false;}
            }
        }
        void Accept(TcpListener server){
            try {
                for(;;) {
                    var socket=server.AcceptTcpClient();
                    string id=Guid.NewGuid().ToString("N");
                    var c=new Client{Socket=socket};
                    lock(gate){
                        if(server!=listener||clients.Count>=24){socket.Close();continue;}
                        clients[id]=c;
                    }
                    Task.Run(()=>Serve(id,c));
                }
            }catch(SocketException){}catch(ObjectDisposedException){}
        }
        static void Write(Stream s,string text){
            byte[] data=Utf.GetBytes(text);s.Write(data,0,data.Length);
        }
        internal static bool ReadRequest(Stream stream,out string header,out string body){
            header=body="";
            byte[] buf=new byte[MaxHeader];int count=0;
            while(count<buf.Length){
                int b=stream.ReadByte();if(b<0||b>127||b==0)return false;
                buf[count++]=(byte)b;
                if(count>=4&&b==10&&buf[count-2]==13&&buf[count-3]==10&&buf[count-4]==13)break;
            }
            if(count>=MaxHeader)return false;
            header=Encoding.ASCII.GetString(buf,0,count-4);
            var lines=header.Split(new[]{"\r\n"},StringSplitOptions.None);
            string[] request=lines[0].Split(' ');
            if(request.Length!=3||!(request[0]=="GET"||request[0]=="POST")||!request[1].StartsWith("/")||
               !(request[2]=="HTTP/1.1"||request[2]=="HTTP/1.0"))return false;
            int size=-1;bool host=false,expect=false,auth=false;
            for(int i=1;i<lines.Length;i++){
                string line=lines[i];int mark=line.IndexOf(':');
                if(mark<=0||line.Contains("\r")||line.Contains("\n"))return false;
                string key=line.Substring(0,mark).ToLowerInvariant(),value=line.Substring(mark+1).Trim();
                if(key.Trim()!=key)return false;
                switch(key) {
                    case "host":
                        if(host||!(value=="127.0.0.1:4174"||value.Equals("localhost:4174",StringComparison.OrdinalIgnoreCase)))return false;
                        host=true;break;
                    case "authorization":if(auth)return false;auth=true;break;
                    case "transfer-encoding":return false;
                    case "expect":expect=value.Equals("100-continue",StringComparison.OrdinalIgnoreCase);break;
                    case "content-length":
                        if(size!=-1||!int.TryParse(value,NumberStyles.None,CultureInfo.InvariantCulture,out size)||size>MaxBody)return false;
                        break;
                }
            }
            if(!host||request[0]=="POST"&&size<0)return false;
            if(size<=0)return true;
            if(expect)Write(stream,"HTTP/1.1 100 Continue\r\n\r\n");
            byte[] data=new byte[size];int offset=0;
            while(offset<size){
                int n=stream.Read(data,offset,size-offset);if(n<=0)return false;offset+=n;
            }
            body=Utf.GetString(data);return true;
        }
        void Serve(string id,Client c) {
            try {
                c.Socket.NoDelay=true;c.Socket.ReceiveTimeout=15000;c.Socket.SendTimeout=15000;
                using(var stream=c.Socket.GetStream()){
                    string head,body;
                    if(!ReadRequest(stream,out head,out body)){
                        Write(stream,"HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");return;
                    }
                    post(new{type="request",id,head,body});
                    Frame f;
                    while(c.Replies.TryTake(out f,390000)){
                        if(f.Data.Length!=0)Write(stream,f.Data);
                        if(f.End)break;
                    }
                }
            }catch(IOException){}catch(SocketException){}catch(ObjectDisposedException){}catch(ArgumentException){}catch(InvalidOperationException){}
            finally{Client removed;clients.TryRemove(id,out removed);c.Close();}
        }
        internal bool Send(string id,string data,bool last){
            Client c;if(!clients.TryGetValue(id,out c))return false;
            try{if(c.Replies.TryAdd(new Frame{Data=data,End=last})){if(last)c.Replies.CompleteAdding();return true;}}catch(InvalidOperationException){}
            c.Close();return false;
        }
        public void Dispose(){
            lock(gate){
                var old=listener;listener=null;if(old!=null)old.Stop();
                foreach(var c in clients.Values)if(!c.Replies.IsAddingCompleted)c.Close();
            }
        }
    }
}
