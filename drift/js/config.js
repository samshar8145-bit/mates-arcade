// ---- Settings you can safely change ----
window.DM = {};
DM.config = Object.assign({
  siteName: 'Driftmates',
  maxPlayers: 8,
  // Party codes are matched by the free public PeerJS service.
  // To run your own later, put { host, port, path, secure } here.
  peerServer: {}
}, window.DM_CONFIG || {});
