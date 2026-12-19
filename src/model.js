const Model=(()=>{
  // Sample whole hands to preserve within-hand correlations and duplicates.
  const stress=[
    ['111/111/111','11111','10/11'],['1/1/1/1/1','111/111','01/11'],
    ['10/10/11','111/010','011/110'],['100/100/111','11/11','1111'],
    ['1/1/1/1','110/011','111/111/111'],['11111','1/1/1/1/1','11/11'],
    ['111','111/001','11'],['11/11/11','10/01','10/10/11']
  ]
  function pool(history,b){
    const same=history.filter(h=>h.n===b.length)
    const close=same.filter(h=>Math.abs(h.fill-Rules.occupied(b)/(b.length*b.length))<.12)
    return close.length>=16?close:same
  }
  function stats(hist){
    const freq=new Map()
    for(const {hand} of hist) for(const s of new Set(hand))freq.set(s,(freq.get(s)||0)+1)
    return [...freq].sort((a,b)=>b[1]-a[1]).map(([s,k])=>{
      // Wilson interval for presence at least once in a confirmed hand.
      const n=hist.length,p=k/n,z=1.96,d=1+z*z/n
      const center=(p+z*z/(2*n))/d,delta=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/d
      return {s,k,p,low:center-delta,high:center+delta}
    })
  }
  function scenarios(hist){
    if(hist.length<12)return stress.map((h,i)=>[h,stress[(i+3)%stress.length]])
    // Deterministic stratified sample of consecutive draws, reproducible on re-analysis.
    return Array.from({length:Math.min(16,hist.length-1)},(_,i)=>{
      const j=Math.floor(i*(hist.length-1)/Math.min(16,hist.length-1))
      return [hist[j].hand,hist[j+1].hand]
    })
  }
  return {pool,stats,scenarios}
})()
