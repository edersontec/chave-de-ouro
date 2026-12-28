"use strict";

const { generateId, encryptText, decryptText } = require("./crypto");

const FREE_LIMIT = 50;

function characterCount(value) {
  return [...String(value).normalize("NFC")].length;
}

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

  async create(texto, senha, plan = "free") {
    const normalized = String(texto).normalize("NFC");
    const length = characterCount(normalized);
    if (length > FREE_LIMIT && !["free_limited", "author_paid", "reader_paid"].includes(plan)) {
      const error = new Error("Escolha uma modalidade para textos acima de 50 caracteres.");
      error.statusCode = 400;
      throw error;
    }
    if (length <= FREE_LIMIT) plan = "free";
    const storedText = plan === "free_limited" ? [...normalized].slice(0, FREE_LIMIT).join("") : normalized;
    const encrypted = encryptText(storedText, senha);
    let id = generateId();

    // O await aqui impede o loop infinito e espera a resposta do banco
    while (await this.store.findById(id)) {
      id = generateId();
    }

    return await this.store.save({ id, ...encrypted, plan });
  }

  decrypt(record, senha) {
    return decryptText(record, senha);
  }
}

module.exports = { MessageModel, FREE_LIMIT, characterCount };
