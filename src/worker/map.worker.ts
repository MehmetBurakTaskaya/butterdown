import { mapColumn, type MapRequest } from '../sim';

/** One landing map, sent back a column at a time so the page can show it filling in. */
self.onmessage = (event: MessageEvent<MapRequest>) => {
  const request = event.data;
  for (let column = 0; column < request.xs.length; column++) {
    const shares = mapColumn(request, column);
    self.postMessage({ column, shares }, { transfer: [shares.buffer] });
  }
  self.postMessage({ column: -1 });
};
