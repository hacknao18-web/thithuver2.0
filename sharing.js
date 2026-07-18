(function attachSharingModule(root) {
  function hashString(value) {
    let hash = 0x811c9dc5;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(36);
  }

  root.QuizSharing = {
    encode(payload) {
      const bytes = new TextEncoder().encode(JSON.stringify(payload));
      let binary = "";
      for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
      return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    },
    decode(encodedPayload) {
      const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(encodedPayload.length / 4) * 4, "=");
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      return JSON.parse(new TextDecoder().decode(bytes));
    },
    createExamId(payload) {
      return `de-${hashString(JSON.stringify({ fileName: payload.fileName, settings: payload.settings, questions: payload.questions }))}`;
    }
  };
}(globalThis));
