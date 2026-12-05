(function () {
  "use strict";

  var scriptEl =
    document.currentScript ||
    document.querySelector("script[data-chatbot-id]");
  if (!scriptEl) return;

  var chatbotId = scriptEl.getAttribute("data-chatbot-id");
  if (!chatbotId) {
    console.error("[NexaDesk Widget] Missing data-chatbot-id attribute.");
    return;
  }

  var scriptUrl = new URL(scriptEl.src, window.location.href);
  var apiBase = scriptEl.getAttribute("data-api-base") || scriptUrl.origin;

  var storageVisitorKey = "nexadesk_visitor_" + chatbotId;
  var storageConvKey = "nexadesk_conv_" + chatbotId;
  var storageHistoryKey = "nexadesk_history_" + chatbotId;

  function getVisitorId() {
    var existing = localStorage.getItem(storageVisitorKey);
    if (existing) return existing;
    var id =
      "vis_" +
      Math.random().toString(36).slice(2) +
      Date.now().toString(36);
    localStorage.setItem(storageVisitorKey, id);
    return id;
  }

  function loadHistory() {
    try {
      var raw = localStorage.getItem(storageHistoryKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveHistory(items) {
    try {
      localStorage.setItem(
        storageHistoryKey,
        JSON.stringify(items.slice(-40))
      );
    } catch {
      // ignore storage errors
    }
  }

  function initWidget(config) {
    var host = document.createElement("div");
    host.id = "nexadesk-widget-root";
    document.body.appendChild(host);
    var shadow = host.attachShadow({ mode: "open" });

    var isLeft = config.position === "bottom-left";
    var primary = config.primaryColor || "#7c3aed";
    var messages = loadHistory();
    var conversationId = localStorage.getItem(storageConvKey) || null;
    var isOpen = false;
    var isSending = false;

    if (messages.length === 0 && config.welcomeMessage) {
      messages.push({ role: "assistant", content: config.welcomeMessage });
    }

    var style = document.createElement("style");
    style.textContent = [
      ":host { all: initial; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }",
      ".nd-launcher { position: fixed; bottom: 20px; " +
        (isLeft ? "left: 20px;" : "right: 20px;") +
        " width: 56px; height: 56px; border-radius: 9999px; border: none; cursor: pointer; background: " +
        primary +
        "; color: #fff; box-shadow: 0 10px 25px rgba(0,0,0,0.28); display: flex; align-items: center; justify-content: center; z-index: 2147483647; transition: transform .15s ease; }",
      ".nd-launcher:hover { transform: scale(1.05); }",
      ".nd-window { position: fixed; bottom: 88px; " +
        (isLeft ? "left: 20px;" : "right: 20px;") +
        " width: 370px; max-width: calc(100vw - 32px); height: 540px; max-height: calc(100vh - 110px); background: #111114; color: #f4f4f5; border: 1px solid #27272a; border-radius: 16px; box-shadow: 0 20px 50px rgba(0,0,0,0.45); display: none; flex-direction: column; overflow: hidden; z-index: 2147483647; }",
      ".nd-window.open { display: flex; }",
      ".nd-header { padding: 14px 16px; background: " +
        primary +
        "; color: #fff; display: flex; align-items: center; justify-content: space-between; gap: 10px; }",
      ".nd-header-left { display: flex; align-items: center; gap: 10px; min-width: 0; }",
      ".nd-logo { width: 32px; height: 32px; border-radius: 9999px; object-fit: cover; background: rgba(255,255,255,0.2); }",
      ".nd-title { font-size: 14px; font-weight: 600; line-height: 1.2; }",
      ".nd-subtitle { font-size: 11px; opacity: 0.85; }",
      ".nd-close { background: transparent; border: none; color: #fff; cursor: pointer; font-size: 20px; line-height: 1; padding: 4px; }",
      ".nd-body { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; }",
      ".nd-msg { max-width: 84%; padding: 9px 12px; border-radius: 12px; font-size: 13.5px; line-height: 1.45; white-space: pre-wrap; word-wrap: break-word; }",
      ".nd-msg.user { align-self: flex-end; background: " +
        primary +
        "; color: #fff; border-bottom-right-radius: 4px; }",
      ".nd-msg.assistant { align-self: flex-start; background: #202026; color: #f4f4f5; border: 1px solid #2d2d35; border-bottom-left-radius: 4px; }",
      ".nd-msg.error { align-self: center; background: rgba(239,68,68,0.15); color: #fca5a5; border: 1px solid rgba(239,68,68,0.3); font-size: 12px; }",
      ".nd-typing { align-self: flex-start; font-size: 12px; color: #a1a1aa; padding: 4px 8px; }",
      ".nd-footer { padding: 10px; border-top: 1px solid #27272a; display: flex; gap: 8px; background: #141418; }",
      ".nd-input { flex: 1; background: #1d1d22; color: #f4f4f5; border: 1px solid #2e2e36; border-radius: 10px; padding: 9px 12px; font-size: 13.5px; outline: none; }",
      ".nd-input:focus { border-color: " + primary + "; }",
      ".nd-send { background: " +
        primary +
        "; color: #fff; border: none; border-radius: 10px; padding: 0 14px; font-size: 13px; font-weight: 600; cursor: pointer; }",
      ".nd-send:disabled { opacity: 0.5; cursor: not-allowed; }",
    ].join("\n");

    var wrapper = document.createElement("div");
    wrapper.innerHTML = [
      '<div class="nd-window" part="window">',
      '  <div class="nd-header">',
      '    <div class="nd-header-left">',
      config.logoUrl
        ? '<img class="nd-logo" src="' +
          config.logoUrl.replace(/"/g, "&quot;") +
          '" alt="" />'
        : "",
      "      <div>",
      '        <div class="nd-title"></div>',
      '        <div class="nd-subtitle"></div>',
      "      </div>",
      "    </div>",
      '    <button class="nd-close" aria-label="Close chat">&times;</button>',
      "  </div>",
      '  <div class="nd-body"></div>',
      '  <form class="nd-footer">',
      '    <input class="nd-input" type="text" maxlength="2000" />',
      '    <button class="nd-send" type="submit">Send</button>',
      "  </form>",
      "</div>",
      '<button class="nd-launcher" aria-label="Open chat">',
      '  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>',
      "</button>",
    ].join("");

    shadow.appendChild(style);
    shadow.appendChild(wrapper);

    var winEl = shadow.querySelector(".nd-window");
    var launcherEl = shadow.querySelector(".nd-launcher");
    var closeEl = shadow.querySelector(".nd-close");
    var titleEl = shadow.querySelector(".nd-title");
    var subtitleEl = shadow.querySelector(".nd-subtitle");
    var bodyEl = shadow.querySelector(".nd-body");
    var formEl = shadow.querySelector(".nd-footer");
    var inputEl = shadow.querySelector(".nd-input");
    var sendEl = shadow.querySelector(".nd-send");

    titleEl.textContent = config.title || "AI Assistant";
    subtitleEl.textContent = config.subtitle || "Usually replies instantly";
    inputEl.placeholder = config.placeholderText || "Type your message...";

    function renderMessages() {
      bodyEl.innerHTML = "";
      messages.forEach(function (m) {
        var el = document.createElement("div");
        el.className = "nd-msg " + m.role;
        el.textContent = m.content;
        bodyEl.appendChild(el);
      });
      if (isSending) {
        var typing = document.createElement("div");
        typing.className = "nd-typing";
        typing.textContent = "Typing...";
        bodyEl.appendChild(typing);
      }
      bodyEl.scrollTop = bodyEl.scrollHeight;
    }

    function toggleOpen(next) {
      isOpen = typeof next === "boolean" ? next : !isOpen;
      if (isOpen) {
        winEl.classList.add("open");
        renderMessages();
        setTimeout(function () {
          inputEl.focus();
        }, 50);
      } else {
        winEl.classList.remove("open");
      }
    }

    launcherEl.addEventListener("click", function () {
      toggleOpen();
    });
    closeEl.addEventListener("click", function () {
      toggleOpen(false);
    });

    formEl.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = inputEl.value.trim();
      if (!text || isSending) return;

      inputEl.value = "";
      messages.push({ role: "user", content: text });
      saveHistory(messages);
      isSending = true;
      sendEl.disabled = true;
      renderMessages();

      fetch(apiBase + "/api/widget/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatbotId: chatbotId,
          visitorId: getVisitorId(),
          conversationId: conversationId,
          message: text,
        }),
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (result) {
          isSending = false;
          sendEl.disabled = false;
          if (!result.ok) {
            messages.push({
              role: "error",
              content: result.data.error || "Unable to send message.",
            });
          } else {
            if (result.data.conversationId) {
              conversationId = result.data.conversationId;
              localStorage.setItem(storageConvKey, conversationId);
            }
            if (result.data.reply) {
              messages.push({ role: "assistant", content: result.data.reply });
            } else if (result.data.notice) {
              messages.push({ role: "assistant", content: result.data.notice });
            }
          }
          saveHistory(messages);
          renderMessages();
        })
        .catch(function () {
          isSending = false;
          sendEl.disabled = false;
          messages.push({
            role: "error",
            content: "Connection error. Please try again.",
          });
          renderMessages();
        });
    });

    renderMessages();
  }

  fetch(
    apiBase +
      "/api/widget/config?chatbotId=" +
      encodeURIComponent(chatbotId)
  )
    .then(function (res) {
      if (!res.ok) throw new Error("Widget unavailable");
      return res.json();
    })
    .then(initWidget)
    .catch(function (err) {
      console.warn("[NexaDesk Widget]", err.message);
    });
})();
