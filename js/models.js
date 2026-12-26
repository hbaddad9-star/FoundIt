// Domain classes. Names match the class diagram in the design document.
class User {
  constructor(row) { Object.assign(this, row); }
  login(passwordHash) { return this.passwordHash === passwordHash; }
  logout() { sessionStorage.removeItem('foundit-user'); }
}

class Student extends User {
  reportLost(items, details) { return items.create(this, 'lost', details); }
  reportFound(items, details) { return items.create(this, 'found', details); }
  submitClaim(claims, itemId, details) { return claims.create(this, itemId, details); }
  closeReport(items, itemId) { return items.close(this, itemId); }
}

class SecurityStaff extends User {
  receiveItem(items, itemId) { return items.receive(itemId); }
  reviewClaim(claims, claimId, approved) { return claims.review(this, claimId, approved); }
  recordHandover(claims, itemId) { return claims.handover(itemId); }
  removeReport(items, itemId) { return items.remove(itemId); }
  cancelApproval(claims, claimId) { return claims.cancel(claimId); }
}

class Item {
  constructor(row) { Object.assign(this, row); }
  matches(keyword) {
    return `${this.title} ${this.description} ${this.location}`.toLowerCase().includes(keyword.trim().toLowerCase());
  }
  receive() {
    if (this.type !== 'found' || this.status !== 'Reported') throw new Error('لا يمكن استلام هذا الغرض');
    this.status = 'InCustody';
  }
  close() {
    if (this.type !== 'lost' || this.status !== 'Reported') throw new Error('لا يمكن إغلاق هذا البلاغ');
    this.status = 'Closed';
  }
  markReturned() {
    if (this.status !== 'InCustody') throw new Error('الغرض ليس بعهدة الأمن');
    this.status = 'Returned';
  }
}

class Claim {
  constructor(row) { Object.assign(this, row); }
  approve(staffId) { this.decide('Approved', staffId); }
  reject(staffId) { this.decide('Rejected', staffId); }
  cancel() {
    if (this.status !== 'Approved') throw new Error('لا يوجد قبول لإلغائه');
    this.status = 'Cancelled';
  }
  decide(status, staffId) {
    if (this.status !== 'Pending') throw new Error('تمت مراجعة هذا الطلب');
    this.status = status;
    this.reviewedBy = staffId;
  }
}

class Notification {
  constructor(row) { Object.assign(this, row); }
  markRead() { this.isRead = true; }
}
