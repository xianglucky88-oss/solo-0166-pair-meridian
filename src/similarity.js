export function dot(a,b) {
  let result = 0;
  for (let i = 0; i < a.length; i++) result += a[i] * b[i];
  return result;
}
export function logit(a,b,temperature) { return dot(a.unit,b.unit) / temperature; }
