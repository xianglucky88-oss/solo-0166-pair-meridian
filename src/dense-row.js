export function denseRow(logits, labels) {
  const anchor = logits.reduce((best,value) => Math.max(best,value),-Infinity);
  const logTotal = Math.log(logits.reduce((sum,value) => sum+Math.exp(value-anchor),0));
  let loss = 0;
  for (const i of labels) loss += anchor-logits[i]+logTotal;
  return loss/labels.size;
}
