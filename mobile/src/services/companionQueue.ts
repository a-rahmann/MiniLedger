import { Loan, User } from '../types';

export interface CompanionMessage {
  id: string;
  type: 'greeting' | 'overdue' | 'upcoming' | 'transaction' | 'idle';
  tag?: string;
  text: string;
  durationMs: number;
  priority: number; // 1: transaction, 2: overdue, 3: upcoming, 4: greeting, 5: idle
}

export interface TransactionNotificationPayload {
  type: 'created' | 'full_repayment' | 'partial_repayment';
  friendName: string;
  amount: number;
  remainingAmount?: number;
}

const IDLE_MESSAGES = [
  "Everything in its place. ✨",
  "I'm keeping an eye on your ledger.",
  "Need to check on a loan? I'm here."
];

/**
 * CompanionQueueManager:
 * Manages the sequential display of messages shown above the MiniLedger mascot on the Dashboard.
 *
 * Priority order:
 * 1. Immediate transaction confirmations (created loan, recorded payment)
 * 2. Overdue loan reminders
 * 3. Upcoming payments due within 7 days
 * 4. Welcome greeting
 * 5. General idle tips
 */
class CompanionQueueManager {
  private queue: CompanionMessage[] = [];
  private activeMessage: CompanionMessage | null = null;
  private listeners = new Set<(msg: CompanionMessage | null) => void>();

  private hasGreetingShown = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastIdleIndex = -1;

  // Cached data for rebuilding queue
  private currentLoans: Loan[] = [];
  private currentUser: User | null = null;
  private currentFormatAmount: (amount: number, hideSymbol?: boolean) => string = (a) => `₹${a}`;

  /**
   * Subscribe to active message updates (used by MascotMessageCard)
   */
  public subscribe(listener: (msg: CompanionMessage | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.activeMessage);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener(this.activeMessage));
  }

  private clearTimer() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private scheduleNext(durationMs: number = 6000) {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.advance();
    }, durationMs);
  }

  /**
   * Syncs latest user and loans data from Dashboard to generate alerts
   */
  public syncData(
    loans: Loan[],
    user: User | null,
    formatAmount: (amount: number, hideSymbol?: boolean) => string
  ) {
    this.currentLoans = loans;
    this.currentUser = user;
    this.currentFormatAmount = formatAmount;

    // Initialize queue on first load if idle
    if (!this.activeMessage && this.queue.length === 0) {
      this.populateQueue();
      this.advance();
    }
  }

  /**
   * Populates the message queue based on priorities
   */
  private populateQueue() {
    const list: CompanionMessage[] = [];
    const format = this.currentFormatAmount;

    // 1. Welcome Greeting (First session message)
    if (!this.hasGreetingShown) {
      const name = this.currentUser?.name;
      list.push({
        id: `greeting-${Date.now()}`,
        type: 'greeting',
        text: name ? `Hey ${name}! Welcome back 👋` : 'Welcome back to MiniLedger! 👋',
        durationMs: 5000,
        priority: 4
      });
      this.hasGreetingShown = true;
    }

    // 2. Overdue loan reminders
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const overdueLoans = this.currentLoans
      .filter((l) => l.status === 'pending')
      .map((l) => {
        const remaining = l.remainingAmount ?? (l.amount - (l.paidAmount || 0));
        const [y, m, d] = l.dueDate.split('-').map(Number);
        const dueObj = new Date(y, m - 1, d);
        const diffDays = Math.round((dueObj.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const isOverdue = l.isOverdue || diffDays < 0;
        const daysOverdue = Math.max(1, Math.abs(diffDays));
        return { loan: l, remaining, isOverdue, daysOverdue, diffDays };
      })
      .filter((item) => item.remaining > 0 && item.isOverdue)
      .sort((a, b) => b.daysOverdue - a.daysOverdue);

    overdueLoans.forEach((item) => {
      const daysText = item.daysOverdue === 1 ? '1 day' : `${item.daysOverdue} days`;
      list.push({
        id: `overdue-${item.loan.id}`,
        type: 'overdue',
        tag: 'OVERDUE ALERT',
        text: `${item.loan.friendName}'s ${format(item.remaining)} repayment is ${daysText} overdue.`,
        durationMs: 7000,
        priority: 2
      });
    });

    // 3. Upcoming loan reminders (due within 7 days)
    const upcomingLoans = this.currentLoans
      .filter((l) => l.status === 'pending')
      .map((l) => {
        const remaining = l.remainingAmount ?? (l.amount - (l.paidAmount || 0));
        const [y, m, d] = l.dueDate.split('-').map(Number);
        const dueObj = new Date(y, m - 1, d);
        const diffDays = Math.round((dueObj.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return { loan: l, remaining, diffDays };
      })
      .filter((item) => item.remaining > 0 && item.diffDays >= 0 && item.diffDays <= 7)
      .sort((a, b) => a.diffDays - b.diffDays);

    upcomingLoans.forEach((item) => {
      let whenText = item.diffDays === 0 ? 'due today' : item.diffDays === 1 ? 'due tomorrow' : `due in ${item.diffDays} days`;
      list.push({
        id: `upcoming-${item.loan.id}`,
        type: 'upcoming',
        tag: 'UPCOMING DUE',
        text: `${item.loan.friendName}'s ${format(item.remaining)} repayment is ${whenText}.`,
        durationMs: 6000,
        priority: 3
      });
    });

    // 4. Idle helpful message
    let nextIndex = (this.lastIdleIndex + 1) % IDLE_MESSAGES.length;
    this.lastIdleIndex = nextIndex;
    list.push({
      id: `idle-${Date.now()}`,
      type: 'idle',
      text: IDLE_MESSAGES[nextIndex],
      durationMs: 6000,
      priority: 5
    });

    this.queue = list;
  }

  /**
   * Trigger immediate high-priority notification after creating a loan or recording a payment
   */
  public notifyTransaction(payload: TransactionNotificationPayload) {
    const format = this.currentFormatAmount;
    let messageText = '';
    let tag = 'PAYMENT RECEIVED';

    if (payload.type === 'created') {
      tag = 'LOAN RECORDED';
      messageText = `Loan of ${format(payload.amount)} recorded for ${payload.friendName}.`;
    } else if (payload.type === 'full_repayment') {
      messageText = `${format(payload.amount)} received from ${payload.friendName}!`;
    } else if (payload.type === 'partial_repayment') {
      const remainingText = payload.remainingAmount !== undefined ? ` ${format(payload.remainingAmount)} remaining.` : '';
      messageText = `${format(payload.amount)} received from ${payload.friendName}.${remainingText}`;
    }

    const txMessage: CompanionMessage = {
      id: `tx-${Date.now()}`,
      type: 'transaction',
      tag,
      text: messageText,
      durationMs: 6000,
      priority: 1
    };

    this.clearTimer();
    this.activeMessage = txMessage;
    this.notify();
    this.scheduleNext(txMessage.durationMs);
  }

  /**
   * Advances to next message in queue or closes bubble when finished
   */
  public advance() {
    this.clearTimer();

    if (this.queue.length > 0) {
      this.activeMessage = this.queue.shift()!;
      this.notify();
      this.scheduleNext(this.activeMessage.durationMs);
    } else {
      this.activeMessage = null;
      this.notify();
    }
  }

  /**
   * Tapping the mascot reopens fresh alerts or a tip if closed
   */
  public reopen() {
    if (this.activeMessage) {
      this.advance();
      return;
    }
    this.populateQueue();
    this.advance();
  }

  public getActiveMessage(): CompanionMessage | null {
    return this.activeMessage;
  }
}

export const companionQueue = new CompanionQueueManager();
