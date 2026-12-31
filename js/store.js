// طبقة البيانات الموحدة — الاتصال اللحظي المباشر مع قاعدة البيانات السحابية

import {
  db,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  writeBatch,
  runTransaction,
  serverTimestamp
} from "../firebase-config.js";
import { normalizeArabic } from "./utils.js";

export class WarehouseStore {
  constructor() {
    this.unsubs = [];
    this.userUnsubs = [];
  }

  cleanup() {
    this.unsubs.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
    this.unsubs = [];
    this.cleanupUsers();
  }

  cleanupUsers() {
    this.userUnsubs.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
    this.userUnsubs = [];
  }

  // ---------- إدارة مستندات المستخدمين ----------
  async getUserProfile(uid) {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  }

  // إنشاء/تحديث مستند المستخدم تلقائياً عند تسجيل الدخول دون المساس بحقول الربط بالفرع
  async ensureUserDocument(uid, { email, role }) {
    await setDoc(
      doc(db, "users", uid),
      {
        email,
        role,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  }

  // ربط حساب فرع بفرع محدد وتحديث الاسم الظاهر تلقائياً
  async linkUserToBranch({ uid, branchId, branchName, displayName }) {
    await setDoc(
      doc(db, "users", uid),
      {
        branchId,
        branchName,
        displayName,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  }

  // اشتراك لحظي في مستند المستخدم الحالي (لانعكاس أي ربط جديد فوراً في بوابة الفرع)
  subscribeUserProfile(uid, onProfile, onError) {
    const unsub = onSnapshot(
      doc(db, "users", uid),
      (snap) => {
        if (snap.exists() && onProfile) {
          onProfile({ id: snap.id, ...snap.data() });
        }
      },
      (err) => {
        console.warn("User profile listener error:", err);
        if (onError) onError(err, "users");
      }
    );
    this.userUnsubs.push(unsub);
    return unsub;
  }

  // اشتراك لحظي في جميع حسابات المستخدمين (لوحة الأدمن — قسم ربط حسابات الأفرع)
  subscribeUsers(onUsers, onError) {
    const unsub = onSnapshot(
      collection(db, "users"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => String(a.email || "").localeCompare(String(b.email || "")));
        if (onUsers) onUsers(list);
      },
      (err) => {
        console.error("Users listener error:", err);
        if (onError) onError(err, "users");
      }
    );
    this.userUnsubs.push(unsub);
    return unsub;
  }

  // ---------- الاشتراك اللحظي في البيانات ----------
  subscribeAll({ onCategories, onItems, onBranches, onOrders, onMovements, onError }) {
    this.cleanup();

    const safeErr = (label) => (err) => {
      console.error(`Data error (${label}):`, err);
      if (onError) onError(err, label);
    };

    const uCats = onSnapshot(collection(db, "categories"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onCategories(list.sort((a, b) => (a.order || 0) - (b.order || 0)));
    }, safeErr("categories"));

    const uItems = onSnapshot(collection(db, "items"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onItems(list);
    }, safeErr("items"));

    const uBranches = onSnapshot(collection(db, "branches"), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onBranches(list);
    }, safeErr("branches"));

    const qOrders = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(150));
    const uOrders = onSnapshot(qOrders, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onOrders(list);
    }, safeErr("orders"));

    const qMov = query(collection(db, "movements"), orderBy("createdAt", "desc"), limit(200));
    const uMov = onSnapshot(qMov, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onMovements(list);
    }, safeErr("movements"));

    this.unsubs.push(uCats, uItems, uBranches, uOrders, uMov);
    return () => this.cleanup();
  }

  // ---------- الأصناف ----------
  async saveItem(itemData, isEdit = false) {
    const cleanSku = String(itemData.sku || "").trim().toUpperCase().replace(/\//g, "-");
    const id = isEdit ? itemData.id : (cleanSku || `ITM-${Date.now().toString().slice(-5)}`);
    const stockVal = Number(itemData.stockQty ?? itemData.stock) || 0;
    const payload = {
      sku: cleanSku || id,
      name: String(itemData.name || "").trim(),
      categoryId: itemData.categoryId,
      unit: String(itemData.unit || "وحدة").trim(),
      stock: stockVal,
      stockQty: stockVal,
      minStock: Number(itemData.minStock) || 0,
      cost: Number(itemData.cost) || 0,
      supplier: String(itemData.supplier || "").trim(),
      step: Number(itemData.step) || 1
    };

    await setDoc(doc(db, "items", id), {
      ...payload,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return id;
  }

  async deleteItem(itemId) {
    await deleteDoc(doc(db, "items", itemId));
  }

  // ---------- مزامنة المنتجات من Google Sheets CSV ----------
  // القواعد:
  // - الأصناف الجديدة تُضاف برصيد 0 (stock: 0 و stockQty: 0)
  // - الأصناف الموجودة تُحدَّث حسب الكود (sku) بدون لمس أو تصفير stock / stockQty
  async syncItemsFromCsv(csvRows, existingItems = [], existingCategories = []) {
    if (!Array.isArray(csvRows) || csvRows.length < 2) {
      throw new Error("الملف فارغ أو لا يحتوي على صفوف بيانات");
    }

    const catByNormName = new Map();
    const allCats = [...existingCategories];
    let maxCatOrder = allCats.reduce((m, c) => Math.max(m, Number(c.order) || 0), 0);
    allCats.forEach((c) => {
      catByNormName.set(normalizeArabic(c.name), c);
      catByNormName.set(normalizeArabic(c.id), c);
    });

    const newCategories = [];
    const resolveCategoryId = (rawCatName) => {
      const cleanName = String(rawCatName || "").trim() || "عام";
      const key = normalizeArabic(cleanName);
      if (catByNormName.has(key)) return catByNormName.get(key).id;

      const slug =
        cleanName
          .toLowerCase()
          .replace(/[^\u0600-\u06FFa-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || `cat-${Date.now().toString(36)}`;
      const catId = `cat-${slug}`;
      const newCat = { id: catId, name: cleanName, icon: "package", order: ++maxCatOrder };
      catByNormName.set(key, newCat);
      newCategories.push(newCat);
      return catId;
    };

    const itemBySku = new Map();
    existingItems.forEach((it) => {
      const skuKey = String(it.sku || it.id || "").trim().toUpperCase();
      if (skuKey) itemBySku.set(skuKey, it);
    });

    const dataRows = csvRows.slice(1);
    const toCreate = [];
    const toUpdate = [];
    let skipped = 0;

    dataRows.forEach((cols) => {
      const sku = String(cols[0] || "").trim().toUpperCase().replace(/\//g, "-");
      const name = String(cols[1] || "").trim();
      const categoryName = String(cols[2] || "").trim();
      const unit = String(cols[3] || "").trim() || "وحدة";
      const imageUrl = String(cols[4] || "").trim();

      if (!sku || !name) {
        skipped++;
        return;
      }

      const categoryId = resolveCategoryId(categoryName);
      const existing = itemBySku.get(sku);

      if (existing) {
        toUpdate.push({
          id: existing.id || sku,
          payload: { sku, name, categoryId, unit, imageUrl }
        });
      } else {
        const created = {
          id: sku,
          sku,
          name,
          categoryId,
          unit,
          imageUrl,
          stock: 0,
          stockQty: 0,
          minStock: 0,
          cost: 0,
          supplier: "",
          step: 1
        };
        itemBySku.set(sku, created);
        toCreate.push(created);
      }
    });

    const ops = [];
    newCategories.forEach((cat) => {
      ops.push({ type: "set", ref: doc(db, "categories", cat.id), data: cat });
    });
    toUpdate.forEach(({ id, payload }) => {
      ops.push({
        type: "update",
        ref: doc(db, "items", id),
        data: { ...payload, updatedAt: serverTimestamp() }
      });
    });
    toCreate.forEach((item) => {
      const { id, ...rest } = item;
      ops.push({
        type: "set",
        ref: doc(db, "items", id),
        data: { ...rest, updatedAt: serverTimestamp() }
      });
    });

    const CHUNK_SIZE = 400;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      ops.slice(i, i + CHUNK_SIZE).forEach((op) => {
        if (op.type === "update") batch.update(op.ref, op.data);
        else batch.set(op.ref, op.data, { merge: true });
      });
      await batch.commit();
    }

    return { added: toCreate.length, updated: toUpdate.length, skipped };
  }

  // ---------- استلام بضاعة (IN) أو تسوية جرد (ADJUST) ----------
  async receiveStock({ itemId, qty, supplier, reference, note, userName }) {
    const added = Number(qty);
    if (!Number.isFinite(added) || added <= 0) {
      throw new Error("الكمية يجب أن تكون أكبر من صفر");
    }

    const itemRef = doc(db, "items", itemId);
    const movRef = doc(collection(db, "movements"));
    return runTransaction(db, async (tx) => {
      const snap = await tx.get(itemRef);
      if (!snap.exists()) throw new Error("الصنف غير موجود");
      const data = snap.data();
      const beforeQty = Number(data.stockQty ?? data.stock) || 0;
      const afterQty = beforeQty + added;
      const updatePayload = { stock: afterQty, stockQty: afterQty, updatedAt: serverTimestamp() };
      if (supplier) updatePayload.supplier = supplier;
      tx.update(itemRef, updatePayload);
      tx.set(movRef, {
        type: "IN",
        itemId,
        sku: data.sku || itemId,
        itemName: data.name,
        unit: data.unit,
        qty: added,
        beforeQty,
        afterQty,
        reference: reference || "توريد مباشر",
        supplier: supplier || data.supplier || "",
        note: note || "",
        userName: userName || "مدير المستودع",
        createdAt: serverTimestamp()
      });
      return { beforeQty, afterQty };
    });
  }

  async adjustStock({ itemId, newStock, note, userName }) {
    const target = Number(newStock);
    if (!Number.isFinite(target) || target < 0) {
      throw new Error("الرصيد الجديد غير صالح");
    }

    const itemRef = doc(db, "items", itemId);
    const movRef = doc(collection(db, "movements"));
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(itemRef);
      if (!snap.exists()) throw new Error("الصنف غير موجود");
      const data = snap.data();
      const beforeQty = Number(data.stockQty ?? data.stock) || 0;
      tx.update(itemRef, { stock: target, stockQty: target, updatedAt: serverTimestamp() });
      tx.set(movRef, {
        type: "ADJUST",
        itemId,
        sku: data.sku || itemId,
        itemName: data.name,
        unit: data.unit,
        qty: target - beforeQty,
        beforeQty,
        afterQty: target,
        reference: "جرد يدوي",
        note: note || "تسوية رصيد المخزون",
        userName: userName || "مدير المستودع",
        createdAt: serverTimestamp()
      });
    });
  }

  // ---------- طلبيات الفروع ----------
  async createOrder({ branchId, branchName, requestedBy, priority, notes, items }) {
    if (!items || items.length === 0) {
      throw new Error("السلة فارغة، أضف صنفاً واحداً على الأقل");
    }

    const orderNumber = `ORD-${String(Date.now()).slice(-4)}`;

    const orderPayload = {
      orderNumber,
      branchId,
      branchName,
      requestedBy: requestedBy || "مسؤول الفرع",
      status: "pending",
      priority: priority || "normal",
      notes: String(notes || "").trim(),
      items: items.map((it) => ({
        itemId: it.itemId,
        sku: it.sku,
        name: it.name,
        unit: it.unit,
        requestedQty: Number(it.qty) || 1,
        approvedQty: Number(it.qty) || 1,
        checked: false
      }))
    };

    const docRef = await addDoc(collection(db, "orders"), {
      ...orderPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return { id: docRef.id, ...orderPayload };
  }

  async updateOrderDraft(orderId, { items, status, notes }) {
    const payload = { updatedAt: serverTimestamp() };
    if (items) payload.items = items;
    if (status) payload.status = status;
    if (notes !== undefined) payload.notes = notes;
    await updateDoc(doc(db, "orders", orderId), payload);
  }

  async cancelOrder(orderId) {
    return this.updateOrderDraft(orderId, { status: "cancelled" });
  }

  // صرف الطلبية بالكامل وخصم الكميات المعتمدة تلقائياً من المخزون وتسجيل حركات OUT
  async dispatchOrder(orderId, finalItems, userName) {
    const orderRef = doc(db, "orders", orderId);
    await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error("الطلبية غير موجودة");
      const ord = orderSnap.data();
      if (ord.status === "dispatched" || ord.status === "ready_for_delivery") {
        throw new Error("تم صرف هذه الطلبية مسبقاً");
      }
      if (ord.status === "cancelled") {
        throw new Error("لا يمكن صرف طلبية ملغاة");
      }

      const itemRefs = finalItems.map((line) => doc(db, "items", line.itemId));
      const itemSnaps = await Promise.all(itemRefs.map((ref) => tx.get(ref)));

      finalItems.forEach((line, idx) => {
        const qtyToDeduct = Math.max(0, Number(line.approvedQty) || 0);
        if (qtyToDeduct <= 0) return;
        const snap = itemSnaps[idx];
        if (!snap.exists()) {
          throw new Error(`الصنف "${line.name}" غير موجود في المخزون`);
        }
        const data = snap.data();
        const avail = Number(data.stockQty ?? data.stock) || 0;
        if (qtyToDeduct > avail) {
          throw new Error(`الرصيد غير كافٍ للصنف "${data.name || line.name}" — المتاح: ${avail}، المطلوب صرفه: ${qtyToDeduct}`);
        }
      });

      finalItems.forEach((line, idx) => {
        const qtyToDeduct = Math.max(0, Number(line.approvedQty) || 0);
        if (qtyToDeduct <= 0) return;
        const snap = itemSnaps[idx];
        const data = snap.data();
        const beforeQty = Number(data.stockQty ?? data.stock) || 0;
        const afterQty = beforeQty - qtyToDeduct;

        tx.update(itemRefs[idx], {
          stock: afterQty,
          stockQty: afterQty,
          updatedAt: serverTimestamp()
        });

        const movRef = doc(collection(db, "movements"));
        tx.set(movRef, {
          type: "OUT",
          itemId: line.itemId,
          sku: data.sku || line.sku || line.itemId,
          itemName: data.name || line.name,
          unit: data.unit || line.unit,
          qty: qtyToDeduct,
          beforeQty,
          afterQty,
          reference: ord.orderNumber || orderId,
          branchName: ord.branchName || "",
          note: `صرف طلبية ${ord.branchName || ""}`,
          userName: userName || "مدير المستودع",
          createdAt: serverTimestamp()
        });
      });

      tx.update(orderRef, {
        items: finalItems.map((l) => ({ ...l, checked: true })),
        status: "dispatched",
        dispatchedAt: serverTimestamp(),
        dispatchedBy: userName || "مدير المستودع",
        updatedAt: serverTimestamp()
      });
    });
  }

  // صرف المتاح (Partial Fulfillment) داخل Transaction واحدة لمنع الخصم المزدوج أو السالب
  async partialFulfillOrder(orderId, finalItems, userName) {
    const orderRef = doc(db, "orders", orderId);

    return runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error("الطلبية غير موجودة");
      const ord = orderSnap.data();
      if (ord.status === "dispatched" || ord.status === "ready_for_delivery") {
        throw new Error("تم تجهيز أو صرف هذه الطلبية مسبقاً");
      }
      if (ord.status === "cancelled") {
        throw new Error("لا يمكن صرف طلبية ملغاة");
      }

      const itemRefs = finalItems.map((line) => doc(db, "items", line.itemId));
      const itemSnaps = await Promise.all(itemRefs.map((ref) => tx.get(ref)));

      const fulfilledLines = [];
      const remainingLines = [];
      let totalFulfilledQty = 0;
      let totalRemainingQty = 0;
      const deductions = [];

      finalItems.forEach((line, idx) => {
        const targetQty = Math.max(0, Number(line.approvedQty ?? line.requestedQty) || 0);
        if (targetQty <= 0) return;

        const snap = itemSnaps[idx];
        const data = snap.exists() ? snap.data() : null;
        const availQty = data ? Math.max(0, Number(data.stockQty ?? data.stock) || 0) : 0;

        const fulfilledQty = Math.min(targetQty, availQty);
        const remainingQty = Math.max(0, targetQty - fulfilledQty);

        if (fulfilledQty > 0 && data) {
          deductions.push({
            ref: itemRefs[idx],
            data,
            line,
            qty: fulfilledQty,
            beforeQty: availQty,
            afterQty: availQty - fulfilledQty
          });
          fulfilledLines.push({
            ...line,
            requestedQty: targetQty,
            approvedQty: fulfilledQty,
            fulfilledQty,
            remainingQty,
            checked: true
          });
          totalFulfilledQty += fulfilledQty;
        }

        if (remainingQty > 0) {
          remainingLines.push({
            itemId: line.itemId,
            sku: data?.sku || line.sku || line.itemId,
            name: data?.name || line.name,
            unit: data?.unit || line.unit,
            requestedQty: remainingQty,
            approvedQty: remainingQty,
            checked: false
          });
          totalRemainingQty += remainingQty;
        }
      });

      if (totalFulfilledQty <= 0) {
        throw new Error("لا يوجد رصيد متاح حالياً لأي صنف في هذا الطلب.");
      }

      // خصم المتاح وتسجيل حركات OUT
      deductions.forEach(({ ref, data, line, qty, beforeQty, afterQty }) => {
        tx.update(ref, {
          stock: afterQty,
          stockQty: afterQty,
          updatedAt: serverTimestamp()
        });

        const movRef = doc(collection(db, "movements"));
        tx.set(movRef, {
          type: "OUT",
          itemId: line.itemId,
          sku: data.sku || line.sku || line.itemId,
          itemName: data.name || line.name,
          unit: data.unit || line.unit,
          qty,
          beforeQty,
          afterQty,
          reference: ord.orderNumber || orderId,
          branchName: ord.branchName || "",
          note: `صرف جزئي للطلب ${ord.orderNumber || orderId}`,
          userName: userName || "مدير المستودع",
          createdAt: serverTimestamp()
        });
      });

      // إنشاء طلب فرعي للجزء المتبقي (ناقص) بدون التأثير على الرصيد حالياً
      let backorderOrderId = null;
      let backorderOrderNumber = null;
      if (remainingLines.length > 0) {
        const baseOrderNum = String(ord.orderNumber || orderId.slice(-4)).replace(/-B\d*$/i, "");
        backorderOrderNumber = `${baseOrderNum}-B`;
        const backorderRef = doc(collection(db, "orders"));
        backorderOrderId = backorderRef.id;

        tx.set(backorderRef, {
          orderNumber: backorderOrderNumber,
          parentOrderId: orderId,
          parentOrderNumber: ord.orderNumber || orderId,
          branchId: ord.branchId || "",
          branchName: ord.branchName || "",
          requestedBy: ord.requestedBy || "مسؤول الفرع",
          status: "partial_backorder",
          priority: ord.priority || "normal",
          notes: `أصناف متبقية من الطلب #${ord.orderNumber || orderId} — قيد التجهيز فور توفر المخزون`,
          items: remainingLines,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }

      // تحديث الطلب الأصلي إلى "تم التجهيز / للتسليم"
      const orderUpdate = {
        items: fulfilledLines,
        status: "ready_for_delivery",
        hasBackorder: remainingLines.length > 0,
        fulfilledQtyTotal: totalFulfilledQty,
        remainingQtyTotal: totalRemainingQty,
        dispatchedAt: serverTimestamp(),
        dispatchedBy: userName || "مدير المستودع",
        updatedAt: serverTimestamp()
      };
      if (backorderOrderId) {
        orderUpdate.backorderOrderId = backorderOrderId;
        orderUpdate.backorderOrderNumber = backorderOrderNumber;
      }

      tx.update(orderRef, orderUpdate);

      return {
        fulfilledQtyTotal: totalFulfilledQty,
        remainingQtyTotal: totalRemainingQty,
        hasBackorder: remainingLines.length > 0,
        backorderOrderNumber
      };
    });
  }

  // ---------- الأفرع ----------
  async saveBranch(branchData, isEdit = false) {
    const id = isEdit && branchData.id
      ? branchData.id
      : `branch-${String(branchData.code || Date.now()).toLowerCase().replace(/[^a-z0-9-]/g, "")}`;

    const payload = {
      name: String(branchData.name || "").trim(),
      code: String(branchData.code || "").trim().toUpperCase(),
      city: String(branchData.city || "الرياض").trim(),
      phone: String(branchData.phone || "").trim(),
      manager: String(branchData.manager || "").trim(),
      active: branchData.active !== false
    };

    await setDoc(doc(db, "branches", id), {
      ...payload,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return id;
  }

  async deleteBranch(branchId) {
    await deleteDoc(doc(db, "branches", branchId));
  }
}
