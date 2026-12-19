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
  // Cover the catalogue in fixed test hands, including the draws in the recording.
  // They are stress tests, not predictions about the actual random generator.
  const tests = stress.concat([
    ['1/1','10/01','11/11/11'],['111/001','10/01','001/001/111'],
    ['1/1/1','11/11','1']
  ])
  const covered = new Set(tests.flat())
  const extra = Rules.catalog.filter(s=>!covered.has(s))
  for(let i=0;i<extra.length;i+=3){
    tests.push([extra[i], extra[i+1] || '11', extra[i+2] || '111'])
  }

  function scenarios(hist){
    const paths = []
    // Replay complete hands rather than independently sampling their three slots.
    // Keep difficult hypothetical draws even after learning from a narrow history.
    const realCount = Math.min(20, Math.max(0, hist.length-3))
    const testCount = Math.max(8, tests.length-realCount)
    const total = testCount + realCount
    let real=0, synthetic=0
    for(let i=0;i<total;i++){
      if(Math.floor((i+1)*realCount/total)>real){
        const j = Math.floor(real++ * (hist.length-3) / realCount)
        paths.push({observed:true, hands:hist.slice(j,j+4).map(h=>h.hand)})
      }else{
        const j = Math.floor(synthetic++ * tests.length / testCount)
        paths.push({observed:false, hands:[0,5,11,17].map(offset=>tests[(j+offset)%tests.length])})
      }
    }
    return paths
  }
  return {pool,stats,scenarios}
})()
