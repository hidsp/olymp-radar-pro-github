import {pipeline,env} from '@huggingface/transformers'
env.allowLocalModels=false
if(env.backends.onnx.wasm)env.backends.onnx.wasm.numThreads=1
self.onmessage=async({data})=>{
 try{
  const transcribe=await pipeline('automatic-speech-recognition','onnx-community/whisper-tiny',{device:'wasm',dtype:'q8',progress_callback:p=>{if(p.status==='progress')self.postMessage({progress:Math.round(p.progress)})}})
  self.postMessage({working:true})
  const result=await transcribe(data.samples,{language:data.lang,task:'transcribe',return_timestamps:true,chunk_length_s:28,stride_length_s:4})
  const chunks=(Array.isArray(result)?result[0]:result).chunks??[]
  self.postMessage({rows:chunks.map(c=>({time:c.timestamp[0],end:c.timestamp[1]??data.samples.length/16000,text:c.text.trim()}))})
 }catch{self.postMessage({error:true})}
}
