import { AppState, AppStateStatus } from 'react-native';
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

class CompanionQueueManager {
  private queue: CompanionMessage[] = [];
  private activeMessage: CompanionMessage | null = null;
  private listeners = new Set<(msg: CompanionMessage | null) => void>();

  // State flags
  private hasGreetingShown = false;
  private processedTransactionIds = new Set<string>();
  private lastIdleIndex = -1;
  private consecutiveIdleCount = 0;
  private maxIdleMessages = 2; // Show 2 idle messages before closing bubble
  private isTransitioning = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  // Stored references for rebuilding queue
  private currentLoans: Loan[] = [];
  private currentUser: User | null = null;
  private currentFormatAmount: (amount: number, hideSymbol?: boolean) => string = (a) => `₹${a}`;

  // AppState tracking
  private appStateSubscription: any = null;
  private isPaused = false;
  private timerStart = 0;
  private remainingTime = 0;

  constructor() {
    this.appStateSubscription = AppState.addEventListener('change', this.handleAppStateChange);
  }

  public subscribe(listener: (msg: CompanionMessage | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.activeMessage);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l(this.activeMessage));
  }

  private getRandomDuration(minSec: number, maxSec: number): number {
    return Math.floor((minSec + Math.random() * (maxSec - minSec)) * 1000);
  }

  private handleAppStateChange = (nextState: AppStateStatus) => {
    if (nextState === 'background' || nextState === 'inactive') {
      this.pauseTimer();
    } else if (nextState === 'active') {
      this.resumeTimer();
    }
  };

  private pauseTimer() {
    if (this.timer && !this.isPaused) {
      clearTimeout(this.timer);
      this.timer = null;
      const elapsed = Date.now() - this.timerStart;
      this.remainingTime = Math.max(1000, (this.activeMessage?.durationMs || 5000) - elapsed);
      this.isPaused = true;
    }
  }

  private resumeTimer() {
    if (this.isPaused && this.activeMessage) {
      this.isPaused = false;
      this.timerStart = Date.now();
      this.timer = setTimeout(() => {
        this.advance();
      }, this.remainingTime || 3000);
    }
  }

  private clearActiveTimer() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.isPaused = false;
    this.remainingTime = 0;
  }

  /**
   * Syncs latest user and loan data from the home screen
   */
  public syncData(
    loans: Loan[],
    user: User | null,
    formatAmount: (amount: number, hideSymbol?: boolean) => string
  ) {
    this.currentLoans = loans;
    this.currentUser = user;
    this.currentFormatAmount = formatAmount;

    // If no active message, initialize queue
    if (!this.activeMessage && this.queue.length === 0) {
      this.populateQueue();
      this.advance();
    }
  }

  /**
   * Builds the message sequence:
   * Stage 1: Greeting
   * Stage 2: Overdue payments
   * Stage 3: Upcoming payments
   * Stage 4: Idle messages
   */
  private populateQueue() {
    const list: CompanionMessage[] = [];
    const format = this.currentFormatAmount;

    // Stage 1: Greeting (First message after opening the app)
    if (!this.hasGreetingShown) {
      const name = this.currentUser?.name;
      const greetingText = name ? `Hey ${name}! Welcome back 👋` : 'Welcome back to MiniLedger! 👋';
      list.push({
        id: `greeting-${Date.now()}`,
        type: 'greeting',
        text: greetingText,
        durationMs: this.getRandomDuration(3, 5),
        priority: 4
      });
      this.hasGreetingShown = true;
    }

    // Stage 2: Overdue Payments
    const overdueLoans = this.currentLoans
      .filter((l) => l.status === 'pending')
      .map((l) => {
        const remaining = l.remainingAmount ?? (l.amount - (l.paidAmount || 0));
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const [y, m, d] = l.dueDate.split('-').map(Number);
        const dueDateObj = new Date(y, m - 1, d);
        const diffDays = Math.round((dueDateObj.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const isOverdue = l.isOverdue || diffDays < 0;
        const daysOverdue = Math.max(1, Math.abs(diffDays));
        return {
          loan: l,
          remaining,
          isOverdue,
          daysOverdue
        };
      })
      .filter((item) => item.remaining > 0 && item.isOverdue)
      .sort((a, b) => b.daysOverdue - a.daysOverdue); // Highest overdue first

    overdueLoans.forEach((item) => {
      const daysText = item.daysOverdue === 1 ? '1 day' : `${item.daysOverdue} days`;
      list.push({
        id: `overdue-${item.loan.id}`,
        type: 'overdue',
        tag: 'OVERDUE ALERT',
        text: `${item.loan.friendName}'s ${format(item.remaining)} repayment is ${daysText} overdue.`,
        durationMs: this.getRandomDuration(5, 10),
        priority: 2
      });
    });

    // Stage 3: Upcoming Payments (if due within 7 days)
    const upcomingLoans = this.currentLoans
      .filter((l) => l.status === 'pending')
      .map((l) => {
        const remaining = l.remainingAmount ?? (l.amount - (l.paidAmount || 0));
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const [y, m, d] = l.dueDate.split('-').map(Number);
        const dueDateObj = new Date(y, m - 1, d);
        const diffDays = Math.round((dueDateObj.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        const isOverdue = l.isOverdue || diffDays < 0;
        return {
          loan: l,
          remaining,
          diffDays,
          isOverdue
        };
      })
      .filter((item) => item.remaining > 0 && !item.isOverdue && item.diffDays <= 7)
      .sort((a, b) => a.diffDays - b.diffDays);

    upcomingLoans.forEach((item) => {
      let whenText = '';
      if (item.diffDays === 0) whenText = 'due today';
      else if (item.diffDays === 1) whenText = 'due tomorrow';
      else whenText = `due in ${item.diffDays} days`;

      list.push({
        id: `upcoming-${item.loan.id}`,
        type: 'upcoming',
        tag: 'UPCOMING DUE',
        text: `${item.loan.friendName}'s ${format(item.remaining)} repayment is ${whenText}.`,
        durationMs: this.getRandomDuration(5, 10),
        priority: 3
      });
    });

    // Stage 5: Idle Messages (2-3 messages without consecutive repetition)
    for (let i = 0; i < this.maxIdleMessages; i++) {
      let nextIndex = Math.floor(Math.random() * IDLE_MESSAGES.length);
      while (nextIndex === this.lastIdleIndex && IDLE_MESSAGES.length > 1) {
        nextIndex = Math.floor(Math.random() * IDLE_MESSAGES.length);
      }
      this.lastIdleIndex = nextIndex;

      list.push({
        id: `idle-${Date.now()}-${i}`,
        type: 'idle',
        text: IDLE_MESSAGES[nextIndex],
        durationMs: this.getRandomDuration(5, 10),
        priority: 5
      });
    }

    this.queue = list;
  }

  /**
   * Immediately notify and queue a transaction confirmation (Priority 1)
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
      id: `tx-${Date.now()}-${Math.random()}`,
      type: 'transaction',
      tag,
      text: messageText,
      durationMs: this.getRandomDuration(5, 8),
      priority: 1
    };

    // Prevent duplicate notification calls within same millisecond
    if (this.processedTransactionIds.has(txMessage.text)) {
      return;
    }
    this.processedTransactionIds.add(txMessage.text);

    // Place directly at front and activate immediately
    this.clearActiveTimer();
    this.activeMessage = txMessage;
    this.notify();
    this.scheduleNext(txMessage.durationMs);
  }

  /**
   * Advances immediately to next message in the queue.
   * If queue is empty, sets activeMessage to null (closes the bubble).
   */
  public advance() {
    if (this.isTransitioning) return;
    this.isTransitioning = true;
    this.clearActiveTimer();

    if (this.queue.length > 0) {
      const next = this.queue.shift()!;
      this.activeMessage = next;
      this.notify();
      this.scheduleNext(next.durationMs);
    } else {
      // All messages in the sequence (including final idle message) have expired!
      // Close the bubble completely, leaving companion visible without bubble.
      this.activeMessage = null;
      this.notify();
    }

    // Reset transitioning flag after a tiny debounce to prevent rapid spam taps
    setTimeout(() => {
      this.isTransitioning = false;
    }, 200);
  }

  private scheduleNext(durationMs: number) {
    this.timerStart = Date.now();
    this.timer = setTimeout(() => {
      this.advance();
    }, durationMs);
  }

  /**
   * When bubble is closed, tapping mascot reopens queue with fresh alerts or an idle message
   */
  public reopen() {
    if (this.activeMessage) {
      this.advance();
      return;
    }
    // Rebuild queue for user interaction
    this.populateQueue();
    this.advance();
  }

  public getActiveMessage(): CompanionMessage | null {
    return this.activeMessage;
  }
}

export const companionQueue = new CompanionQueueManager();
