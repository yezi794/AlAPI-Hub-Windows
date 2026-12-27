using System;
using System.Text;
using System.IO;
using System.Net;
using System.Linq;

namespace AlApi {
    internal static class HostTests {
        static void Check(bool condition,string name){
            if(!condition)throw new Exception(name);
        }
        static bool Accept(string value,out string body){
            string head;
            using(var s=new MemoryStream(Encoding.UTF8.GetBytes(value)))
                return Gateway.ReadRequest(s,out head,out body);
        }
        static void Main(){
            string dir=Path.Combine("out","SelfTests","Host-"+Guid.NewGuid().ToString("N"));
            var store=new Vault(dir);string filename=Path.Combine(dir,"accounts.dat");
            string first=Json.Write(new { account=Guid.NewGuid().ToString("N") });
            string second=Json.Write(new { account=Guid.NewGuid().ToString("N"),info="中文 Unicode" });
            Check(store.Read()=="","empty start");
            Check(store.Save(first)&&new Vault(dir).Read()==first,"initial write");
            Check(store.Save(second)&&new Vault(dir).Read()==second,"atomic replace");
            Check(!Encoding.UTF8.GetString(File.ReadAllBytes(filename)).Contains(second),"encrypted state");
            File.WriteAllBytes(filename,new byte[]{0,1,2});
            var broken=new Vault(dir);
            Check(broken.Read()==null&&!broken.Save(first)&&File.ReadAllBytes(filename).Length==3,"corrupt vault is locked");
            Console.WriteLine("PASS DPAPI round trip, replace and fail closed");
            string s,host="Host: 127.0.0.1:4174\r\n",start="POST /v1/responses HTTP/1.1\r\n"+host;
            string data="{\"input\":\"示例 🌲\"}";
            Check(Accept(start+"Content-Length: "+Encoding.UTF8.GetByteCount(data)+"\r\n\r\n"+data,out s)&&s==data,"body");
            Check(Accept("GET /v1/models HTTP/1.1\r\n"+host+"\r\n",out s),"models");
            Check(Accept("GET /oauth/openrouter?state=example HTTP/1.1\r\nHost: localhost:4174\r\n\r\n",out s),"OAuth callback");
            foreach(string bad in new[]{"","Content-Length: 4194305\r\n","Transfer-Encoding: chunked\r\n","Content-Length: 2\r\nContent-Length: 2\r\n","Content-Length: 10\r\n","Content-Length: -1\r\n"})
                Check(!Accept(start+bad+"\r\nab",out s),"reject invalid framing");
            Check(!Accept("GET /v1/models HTTP/1.1\r\nHost: third.example\r\n\r\n",out s),"reject invalid host");
            Uri u;
            Check(Transport.ValidUrl("https://example.org/v1/models",out u),"https");
            foreach(var bad in new[]{"http://example.org","https://user@example.org","https://127.0.0.1/","file:///a"})
                Check(!Transport.ValidUrl(bad,out u),"invalid destination");
            Check(Transport.Category(new WebException("",WebExceptionStatus.NameResolutionFailure))=="UnknownHostException","dns");
            Check(Transport.Category(new WebException("",WebExceptionStatus.TrustFailure))=="SSLHandshakeException","tls");
            Check(Transport.Category(new WebException("",WebExceptionStatus.Timeout))=="SocketTimeoutException","timeout");
            Check(Json.Codec().Deserialize<Transport.Call>("{\"id\":\"1\",\"method\":\"GET\"}").method=="GET","deserialize");
            Console.WriteLine("PASS gateway HTTP parser, UTF-8, HTTPS guard, network categories and bridge payload");
        }
    }
}
