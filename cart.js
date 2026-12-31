/* Cart and form logic for Kesar Bakes: plain functions, no DOM, so Node can test them.
   Browser: <script src="cart.js"> gives window.Cart. Tests: node --test (Node 22.13+)

   A cart is an array of lines: [{ id: "eggless-brownies", qty: 2 }, ...] in the order items were added.
   Every function returns a NEW cart; never change the one you were given. */
(function (root) {
  'use strict';

  const MAX_QTY = 20;
  const FREE_DELIVERY_ABOVE = 800; // "Free delivery within 5 km on orders above Rs 800"
  const CODE = 'FIRSTBITE';        // 10% off the first order
  const STORAGE_KEY = 'kesar-cart';

  /** "Rs" formatting with Indian digit grouping and no paise: 125000 -> "\u20b91,25,000". Use Intl.NumberFormat('en-IN'). */
  function formatINR(amount) {
    const num = Math.round(Number(amount) || 0);
    return '\u20b9' + new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 0
    }).format(num);
  }

  /** Add qty (a whole number >= 1, otherwise throw a RangeError). Same id again adds to its line. Above MAX_QTY becomes MAX_QTY. */
  function addItem(cart, id, qty = 1) {
    if (!Number.isInteger(qty) || qty < 1) {
      throw new RangeError('Quantity must be a whole number >= 1');
    }
    const list = Array.isArray(cart) ? cart : [];
    const idx = list.findIndex((line) => line.id === id);
    if (idx === -1) {
      return [...list, { id, qty: Math.min(qty, MAX_QTY) }];
    }
    return list.map((line, i) =>
      i === idx ? { ...line, qty: Math.min(line.qty + qty, MAX_QTY) } : { ...line }
    );
  }

  /** Remove the whole line. */
  function removeItem(cart, id) {
    const list = Array.isArray(cart) ? cart : [];
    return list.filter((line) => line.id !== id).map((line) => ({ ...line }));
  }

  /** qty 0 removes the line; above MAX_QTY becomes MAX_QTY; negative or not whole -> RangeError. Unknown id -> unchanged copy. */
  function setQuantity(cart, id, qty) {
    if (!Number.isInteger(qty) || qty < 0) {
      throw new RangeError('Quantity must be a whole number >= 0');
    }
    const list = Array.isArray(cart) ? cart : [];
    if (qty === 0) {
      return removeItem(list, id);
    }
    const capped = Math.min(qty, MAX_QTY);
    return list.map((line) =>
      line.id === id ? { ...line, qty: capped } : { ...line }
    );
  }

  /** [{ id, name, price, qty, lineTotal }] for lines whose item is in the menu AND orderable. */
  function cartLines(cart, menu) {
    const list = Array.isArray(cart) ? cart : [];
    const items = Array.isArray(menu) ? menu : [];
    const byId = new Map(items.map((item) => [item.id, item]));
    const result = [];

    for (const line of list) {
      if (!line || typeof line.id !== 'string') continue;
      const item = byId.get(line.id);
      if (!item || item.orderable === false || typeof item.price !== 'number') continue;
      const qty = Math.min(Math.max(1, Math.floor(Number(line.qty) || 0)), MAX_QTY);
      result.push({
        id: item.id,
        name: item.name,
        price: item.price,
        qty,
        lineTotal: item.price * qty
      });
    }
    return result;
  }

  /** Sum of the line totals. */
  function subtotal(cart, menu) {
    return cartLines(cart, menu).reduce((sum, line) => sum + line.lineTotal, 0);
  }

  /** 10% of the subtotal, rounded to the nearest rupee, if code is FIRSTBITE (ignore case and spaces); otherwise 0. */
  function discountFor(amount, code) {
    const clean = String(code || '').trim().toUpperCase();
    if (clean !== CODE || amount <= 0) return 0;
    return Math.round(amount * 0.1);
  }

  /** How much more the customer must add to get free delivery. Payable must be ABOVE 800, so 800 needs 1 more. */
  function freeDeliveryGap(payable) {
    const amt = Number(payable) || 0;
    if (amt > FREE_DELIVERY_ABOVE) return 0;
    return FREE_DELIVERY_ABOVE + 1 - amt;
  }

  /** Read the cart from storage (localStorage in the browser). Bad or missing data -> []. Keep only valid { id, qty } lines. */
  function loadCart(storage) {
    try {
      if (!storage || typeof storage.getItem !== 'function') return [];
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const valid = [];
      for (const entry of parsed) {
        if (
          entry &&
          typeof entry.id === 'string' &&
          entry.id.trim() !== '' &&
          Number.isInteger(entry.qty) &&
          entry.qty >= 1
        ) {
          valid.push({ id: entry.id, qty: Math.min(entry.qty, MAX_QTY) });
        }
      }
      return valid;
    } catch (_) {
      return [];
    }
  }

  function saveCart(storage, cart) {
    try {
      if (!storage || typeof storage.setItem !== 'function') return;
      storage.setItem(STORAGE_KEY, JSON.stringify(Array.isArray(cart) ? cart : []));
    } catch (_) {
      // Ignore storage quota / private mode errors
    }
  }

  /**
   * data = { name, phone, item, quantity, date, method, address }  today = "YYYY-MM-DD"
   * returns { ok, errors: { field: message } } with the messages from enquiry_form_spec.md:
   * name 2-60 characters; phone 10 digits after removing spaces, dashes and a leading +91;
   * item must be a menu id; quantity whole number 1-20; date "YYYY-MM-DD", not before today,
   * and after today for "custom-birthday-cake"; method "delivery" or "pickup"; address 10-200 characters when method is "delivery".
   */
  function validateEnquiry(data, today, menu) {
    const d = data || {};
    const errors = {};
    const items = Array.isArray(menu) ? menu : [];

    const name = String(d.name || '').trim();
    if (name.length < 2 || name.length > 60) {
      errors.name = 'Enter your name (2 to 60 characters).';
    }

    let phone = String(d.phone || '').replace(/[\s-]/g, '');
    if (phone.startsWith('+91')) {
      phone = phone.slice(3);
    }
    if (!/^\d{10}$/.test(phone)) {
      errors.phone = 'Enter a 10-digit mobile number.';
    }

    const itemId = String(d.item || '').trim();
    const validItem = items.some((m) => m.id === itemId);
    if (!validItem) {
      errors.item = 'Choose an item from the menu.';
    }

    const qty = Number(d.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      errors.quantity = 'Enter a whole number between 1 and 20.';
    }

    const date = String(d.date || '').trim();
    const isoRe = /^\d{4}-\d{2}-\d{2}$/;
    if (!isoRe.test(date) || Number.isNaN(Date.parse(date + 'T00:00:00Z'))) {
      errors.date = 'Choose a valid date.';
    } else if (today && date < today) {
      errors.date = 'Choose today or a future date.';
    } else if (itemId === 'custom-birthday-cake' && today && date <= today) {
      errors.date = "Custom cakes need 24 hours' notice.";
    }

    const method = String(d.method || '').trim();
    if (method !== 'delivery' && method !== 'pickup') {
      errors.method = 'Choose delivery or pickup.';
    }

    if (method === 'delivery') {
      const address = String(d.address || '').trim();
      if (address.length < 10 || address.length > 200) {
        errors.address = 'Enter a delivery address (10 to 200 characters).';
      }
    }

    return {
      ok: Object.keys(errors).length === 0,
      errors
    };
  }

  const api = {
    MAX_QTY,
    FREE_DELIVERY_ABOVE,
    CODE,
    STORAGE_KEY,
    formatINR,
    addItem,
    removeItem,
    setQuantity,
    cartLines,
    subtotal,
    discountFor,
    freeDeliveryGap,
    loadCart,
    saveCart,
    validateEnquiry
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Cart = api;
})(this);