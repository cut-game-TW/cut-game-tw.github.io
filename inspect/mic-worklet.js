// 麥克風的聲音一小塊一小塊送回主程式
registerProcessor('mic', class extends AudioWorkletProcessor { process(inputs){ const c = inputs[0][0]; if(c) this.port.postMessage(c.slice(0)); return true; } });
