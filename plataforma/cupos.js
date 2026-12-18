(function(root){
function cupoGuardado(cupoAsignado){
  const n=Number(cupoAsignado);
  return Number.isSafeInteger(n)&&n>=0?n*2:0;
}
function runtime(value){return Number(value)===-1?Number.MAX_SAFE_INTEGER:Number(value??0);}
function disponibles(max,used){return Number(max)===-1?-1:Math.max(0,runtime(max)-Number(used||0));}
function etiqueta(value){return Number(value)===-1?'Ilimitado':value;}
root.GLD_CUPOS={guardado:cupoGuardado,runtime,disponibles,etiqueta};
})(globalThis);
