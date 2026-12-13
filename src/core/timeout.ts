/** Resolves with the promise's value, or with `fallback` if it takes longer than `ms`. Never rejects for a timeout. */
export function withTimeout<T>(promise:Promise<T>,ms:number,fallback:T):Promise<T>{
  return new Promise<T>((resolve,reject)=>{
    const timer=setTimeout(()=>resolve(fallback),ms);
    promise.then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});
  });
}
