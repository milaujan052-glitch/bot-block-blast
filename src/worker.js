onmessage=({data})=>{
  const result=Strategy.solve(data)
  // Never mix paid rotations with legal moves. Propose a separate rescue
  // only if an exhaustive search has ruled out a normal finish.
  if(!result.partial&&!result.leaves){
    const choices=[]
    for(const [i,s] of data.hand.entries()){
      if(!s)continue
      const t=Rules.rotations(s)[1]
      if(t===s)continue
      const plan=Strategy.solve({...data,hand:data.hand.with(i,t),budget:700})
      if(plan.leaves)choices.push({...plan,rotation:i})
    }
    choices.sort((a,b)=>b.plans[0].value-a.plans[0].value)
    if(choices.length){
      postMessage(choices[0])
      return
    }
  }
  postMessage(result)
}
