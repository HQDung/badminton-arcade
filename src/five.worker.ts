import { choose } from './five'
self.onmessage = ({ data }) => self.postMessage(choose(data.history, data.level))
