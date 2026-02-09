/* Touchstone 3 - script.js (FULL corrected)
   Fixes included:
   - Cart never returns null (prevents getCart().length crash)
   - Storage-safe wrappers (works even if storage is blocked)
   Features:
   - Footer year auto-fill
   - Subscribe validation (Home)
   - Cart (Gallery): Add, View, Clear, Remove item, Process Order + sessionStorage
   - Contact form (About): localStorage
   - Custom order form (Programs): localStorage
*/

(function () {
  "use strict";

  // ---------- Helpers ----------
  const $ = (sel) => document.querySelector(sel);

  function safeJSONParse(str, fallback) {
    try {
      const parsed = JSON.parse(str);
      return parsed === null ? fallback : parsed;
    } catch {
      return fallback;
    }
  }

  function formatMoney(n) {
    const num = Number(n) || 0;
    return num.toFixed(2);
  }

  function setStatus(el, msg, isError = false) {
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("error", !!isError);
    el.classList.toggle("success", !isError && msg.trim().length > 0);
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
  }

  // ---------- Storage wrapper (prevents failures in restricted contexts) ----------
  const memoryStore = { session: {}, local: {} };

  function sessionGet(key) {
    try { return sessionStorage.getItem(key); }
    catch { return memoryStore.session[key] ?? null; }
  }
  function sessionSet(key, value) {
    try { sessionStorage.setItem(key, value); }
    catch { memoryStore.session[key] = value; }
  }
  function sessionRemove(key) {
    try { sessionStorage.removeItem(key); }
    catch { delete memoryStore.session[key]; }
  }

  function localGet(key) {
    try { return localStorage.getItem(key); }
    catch { return memoryStore.local[key] ?? null; }
  }
  function localSet(key, value) {
    try { localStorage.setItem(key, value); }
    catch { memoryStore.local[key] = value; }
  }

  // ---------- Footer Year ----------
  function initYear() {
    const yearEl = $("#year");
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  }

  // ---------- Subscribe (Home) ----------
  function initSubscribe() {
    const form = $("#subscribeForm");
    if (!form) return;

    const emailInput = $("#subscribeEmail");
    const msgEl = $("#subscribeMsg");

    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const email = (emailInput?.value || "").trim();

      if (!email) {
        setStatus(msgEl, "Please enter your email address.", true);
        emailInput?.focus();
        return;
      }
      if (!isValidEmail(email)) {
        setStatus(msgEl, "Please enter a valid email (name@example.com).", true);
        emailInput?.focus();
        return;
      }

      // Optional: store last subscriber email
      localSet("abc_lastSubscriberEmail", email);

      setStatus(msgEl, "Thanks for subscribing! You’re on the list.", false);
      form.reset();
      emailInput?.focus();
    });
  }

  // ---------- Cart (Gallery) ----------
  const CART_KEY = "abc_cartItems";
  const CART_PROCESSED_KEY = "abc_cartProcessed";

  function getCart() {
    const raw = sessionGet(CART_KEY);

    // nothing stored yet
    if (raw === null || raw === undefined || raw === "") return [];

    const parsed = safeJSONParse(raw, []);
    // force array
    return Array.isArray(parsed) ? parsed : [];
  }

  function setCart(items) {
    const safeItems = Array.isArray(items) ? items : [];
    sessionSet(CART_KEY, JSON.stringify(safeItems));
  }

  function clearCart() {
    sessionRemove(CART_KEY);
  }

  function getProcessed() {
    return sessionGet(CART_PROCESSED_KEY) === "true";
  }

  function setProcessed(val) {
    sessionSet(CART_PROCESSED_KEY, val ? "true" : "false");
  }

  function calcTotal(items) {
    return items.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  }

  function updateCartCount() {
    const countEl = $("#cartCount");
    if (!countEl) return;
    countEl.textContent = String(getCart().length);
  }

  function renderCart() {
    const itemsEl = $("#cartItems");
    const totalEl = $("#cartTotal");
    const emptyTextEl = $("#cartEmptyText");

    if (!itemsEl || !totalEl) return;

    const items = getCart();
    itemsEl.innerHTML = "";

    if (items.length === 0) {
      if (emptyTextEl) emptyTextEl.style.display = "block";
      totalEl.textContent = formatMoney(0);
      updateCartCount();
      return;
    }

    if (emptyTextEl) emptyTextEl.style.display = "none";

    const list = document.createElement("ul");
    list.className = "cart-list";

    items.forEach((item, idx) => {
      const li = document.createElement("li");
      li.className = "cart-item";
      li.innerHTML = `
        <span class="cart-item-name">${item.name}</span>
        <span class="cart-item-price">$${formatMoney(item.price)}</span>
        <button class="btn btn-secondary cart-remove" type="button" data-index="${idx}">Remove</button>
      `;
      list.appendChild(li);
    });

    itemsEl.appendChild(list);

    // Remove item buttons
    itemsEl.querySelectorAll(".cart-remove").forEach((btn) => {
      btn.addEventListener("click", () => {
        const index = Number(btn.getAttribute("data-index"));
        const current = getCart();

        if (!Number.isInteger(index) || index < 0 || index >= current.length) return;

        current.splice(index, 1);
        setCart(current);
        setProcessed(false); // cart changed, reset processed state
        renderCart();
        updateCartCount();
        setStatus($("#cartStatus") || $("#cartMsg"), "Item removed from cart.", false);
      });
    });

    totalEl.textContent = formatMoney(calcTotal(items));
    updateCartCount();
  }

  function toggleCartPanel(show) {
    const panel = $("#cartPanel");
    if (!panel) return;
    panel.hidden = !show;
    if (show) renderCart();
  }

  function initCart() {
    const viewBtn = $("#viewCartBtn");
    const clearBtn = $("#clearCartBtn");
    const processBtn = $("#processOrderBtn");
    const cartPanel = $("#cartPanel");

    const addButtons = document.querySelectorAll(".add-to-cart");
    const cartMsg = $("#cartMsg");
    const cartStatus = $("#cartStatus");

    // If cart UI isn't on this page, exit
    if (!viewBtn && addButtons.length === 0 && !clearBtn && !processBtn) return;

    // Ensure bad/old stored values don't break the page
    // If CART_KEY exists but isn't an array, normalize it once.
    const existing = getCart();
    setCart(existing);

    updateCartCount();
    if (cartPanel) renderCart();

    // Add to cart
    addButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const name = btn.getAttribute("data-name");
        const price = btn.getAttribute("data-price");

        if (!id || !name || price === null) {
          setStatus(cartStatus || cartMsg, "Unable to add item (missing product data).", true);
          return;
        }

        const cart = getCart();
        cart.push({ id, name, price: Number(price) || 0 });
        setCart(cart);
        setProcessed(false);
        updateCartCount();

        setStatus(cartStatus || cartMsg, `Added "${name}" to your cart.`, false);
      });
    });

    // View cart toggle
    if (viewBtn) {
      viewBtn.addEventListener("click", () => {
        const isHidden = cartPanel ? cartPanel.hidden : true;
        toggleCartPanel(isHidden);
        setStatus(cartStatus || cartMsg, isHidden ? "Cart opened." : "Cart closed.", false);
      });
    }

    // Clear cart
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        const items = getCart();

        if (items.length === 0) {
          alert("Your cart is already empty.");
          setStatus(cartStatus || cartMsg, "Cart is already empty.", true);
          return;
        }

        const ok = confirm("Clear all items from your cart?");
        if (!ok) return;

        clearCart();
        setProcessed(false);
        renderCart();
        updateCartCount();

        alert("Cart cleared.");
        setStatus(cartStatus || cartMsg, "Cart cleared.", false);
      });
    }

    // Process order
    if (processBtn) {
      processBtn.addEventListener("click", () => {
        const items = getCart();

        if (items.length === 0) {
          alert("You can’t process an empty cart.");
          setStatus(cartStatus || cartMsg, "Add at least one item before processing.", true);
          return;
        }

        if (getProcessed()) {
          alert("This order has already been processed.");
          setStatus(cartStatus || cartMsg, "Order already processed (demo).", true);
          return;
        }

        setProcessed(true);
        alert("Order processed! (Demo) Thank you.");
        setStatus(cartStatus || cartMsg, "Order processed successfully (demo).", false);

        // Keep items for screenshots of sessionStorage before/after processing
        // If you prefer clearing after processing, uncomment:
        // clearCart(); renderCart(); updateCartCount();
      });
    }
  }

  // ---------- Contact Form (About) ----------
  const CONTACT_KEY = "abc_contactSubmissions";

  function initContactForm() {
    const form = $("#contactForm");
    if (!form) return;

    const nameEl = $("#fullName");
    const emailEl = $("#email");
    const messageEl = $("#message");
    const msgEl = $("#contactMsg");

    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const fullName = (nameEl?.value || "").trim();
      const email = (emailEl?.value || "").trim();
      const message = (messageEl?.value || "").trim();

      if (!fullName) { setStatus(msgEl, "Please enter your full name.", true); nameEl?.focus(); return; }
      if (!email || !isValidEmail(email)) { setStatus(msgEl, "Please enter a valid email address.", true); emailEl?.focus(); return; }
      if (!message) { setStatus(msgEl, "Please enter a message.", true); messageEl?.focus(); return; }

      const submission = { fullName, email, message, submittedAt: new Date().toISOString() };

      const existing = safeJSONParse(localGet(CONTACT_KEY), []);
      const safeExisting = Array.isArray(existing) ? existing : [];
      safeExisting.push(submission);
      localSet(CONTACT_KEY, JSON.stringify(safeExisting));

      setStatus(msgEl, "Thanks! Your message has been received.", false);
      form.reset();
      nameEl?.focus();
    });
  }

  // ---------- Custom Order (Programs) ----------
  const CUSTOM_ORDER_KEY = "abc_customOrders";

  function initCustomOrderForm() {
    const form = $("#customOrderForm");
    if (!form) return;

    const goalEl = $("#goal");
    const availEl = $("#availability");
    const budgetEl = $("#budget");
    const msgEl = $("#customOrderMsg");

    form.addEventListener("submit", (e) => {
      e.preventDefault();

      const goal = (goalEl?.value || "").trim();
      const availability = (availEl?.value || "").trim();
      const budget = (budgetEl?.value || "").trim();

      if (!goal) { setStatus(msgEl, "Please select a primary goal.", true); goalEl?.focus(); return; }
      if (!availability) { setStatus(msgEl, "Please select your availability.", true); availEl?.focus(); return; }

      const order = {
        goal,
        availability,
        budget: budget ? Number(budget) : null,
        submittedAt: new Date().toISOString()
      };

      const existing = safeJSONParse(localGet(CUSTOM_ORDER_KEY), []);
      const safeExisting = Array.isArray(existing) ? existing : [];
      safeExisting.push(order);
      localSet(CUSTOM_ORDER_KEY, JSON.stringify(safeExisting));

      setStatus(msgEl, "Request submitted! We’ll reach out with a recommendation.", false);
      form.reset();
      goalEl?.focus();
    });
  }

  // ---------- Init ----------
  document.addEventListener("DOMContentLoaded", () => {
    initYear();
    initSubscribe();
    initCart();
    initContactForm();
    initCustomOrderForm();
  });

})();
