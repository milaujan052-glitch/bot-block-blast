// Each tray slot has one fixed orientation for the entire search.
onmessage = ({data}) => postMessage(Strategy.solve(data))
