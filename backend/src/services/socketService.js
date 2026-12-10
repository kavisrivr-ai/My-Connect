let ioInstance = null;

const initSocket = (io) => {
  ioInstance = io;

  io.on('connection', (socket) => {
    const { userId, branchId, role } = socket.handshake.auth || {};

    if (userId) {
      socket.join(`user:${userId}`);
    }
    if (branchId) {
      socket.join(`branch:${branchId}`);
    }
    if (role === 'super_admin') {
      socket.join('org:super_admin');
    }
    socket.join('org:all');

    socket.on('join:user', (id) => {
      if (id) socket.join(`user:${id}`);
    });

    socket.on('disconnect', () => {
      // Handled gracefully
    });
  });
};

const getIO = () => ioInstance;

const emitToUser = (userId, event, payload) => {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId}`).emit(event, payload);
  }
};

const emitToBranch = (branchId, event, payload) => {
  if (ioInstance && branchId) {
    ioInstance.to(`branch:${branchId}`).emit(event, payload);
    ioInstance.to('org:super_admin').emit(event, payload);
  }
};

const emitToOrg = (event, payload) => {
  if (ioInstance) {
    ioInstance.to('org:all').emit(event, payload);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToBranch,
  emitToOrg,
};
