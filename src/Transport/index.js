/**
 * Базовый интерфейс соединения.
 * Все методы должны быть реализованы в наследниках.
 */
export class AbstractConnection {
  send(data) {
    throw new Error("Method 'send' must be implemented")
  }
  
  onMessage(callback) {
    throw new Error("Method 'onMessage' must be implemented")
  }
  
  close() {
    throw new Error("Method 'close' must be implemented")
  }
  
  onClose(callback) {
    throw new Error("Method 'onClose' must be implemented")
  }
  
  onError(callback) {
    throw new Error("Method 'onError' must be implemented")
  }
}
