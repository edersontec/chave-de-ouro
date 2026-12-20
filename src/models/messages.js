"use strict";

const { generateId, encryptText, decryptText } = require("./crypto");

class MessageModel {
  constructor(store) {
    this.store = store;
  }

  async list() {
    return await this.store.list();
  }

  async find(id) {
    return await this.store.findById(id);
  }

  async create(texto, senha) {
    const encrypted = encryptText(texto, senha);
    let id = generateId();

    // O await aqui impede o loop infinito e espera a resposta do banco
    while (await this.store.findById(id)) {
      id = generateId();
    }

    return await this.store.save({ id, ...encrypted });
  }

  decrypt(record, senha) {
    return decryptText(record, senha);
  }
}

module.exports = { MessageModel };
