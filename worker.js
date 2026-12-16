const cors = {
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = origin === "https://mdhammad0786.github.io";
    const headers = {...cors, "Access-Control-Allow-Origin": allowed ? origin : "null"};
    if (request.method === "OPTIONS") return new Response(null,{headers});
    if (!allowed) return new Response(JSON.stringify({error:"Origin not allowed"}),{status:403,headers});
    if (request.method !== "POST") return new Response(JSON.stringify({error:"POST only"}),{status:405,headers});
    if (!env.GEMINI_API_KEY) return new Response(JSON.stringify({error:"GEMINI_API_KEY secret is not configured"}),{status:503,headers});
    try {
      const body = await request.json();
      const message = String(body.message || "").trim().slice(0,4000);
      if (!message) return new Response(JSON.stringify({error:"Message is empty"}),{status:400,headers});
      const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
      const contents = [];
      for (const item of history) {
        if (!item || !["user","model"].includes(item.role)) continue;
        contents.push({role:item.role,parts:[{text:String(item.text||"").slice(0,4000)}]});
      }
      contents.push({role:"user",parts:[{text:message}]});
      const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key="+encodeURIComponent(env.GEMINI_API_KEY),{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({systemInstruction:{parts:[{text:"You are Noor, a helpful, warm, respectful Hindi-English voice assistant. Reply naturally and concisely in the language the user uses. Be honest about limitations."}]},contents,generationConfig:{temperature:0.7,maxOutputTokens:500}})
      });
      const data=await upstream.json();
      if(!upstream.ok)return new Response(JSON.stringify({error:data.error?.message||"Gemini request failed"}),{status:502,headers});
      const reply=data.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("").trim();
      if(!reply)return new Response(JSON.stringify({error:"AI returned no text"}),{status:502,headers});
      return new Response(JSON.stringify({reply}),{status:200,headers});
    } catch(e) { return new Response(JSON.stringify({error:"Invalid request or AI service unavailable"}),{status:500,headers}); }
  }
};