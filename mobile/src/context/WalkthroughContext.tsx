import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { FinancialSummary, Loan } from '../types';
import { navigationRef } from '../navigation/navigationRef';

export interface TargetLayout {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WalkthroughStepConfig {
  id: string;
  badge: string;
  title: string;
  targetId?: string;
  screenTarget?: 'dashboard' | 'addLoan' | 'loanDetails' | 'calculator' | 'insights' | 'history' | 'settings';
  getDescription: (data: { loans: Loan[]; summary: FinancialSummary | null; formatAmount: (n: number) => string }) => string;
}

export const WALKTHROUGH_STEPS: WalkthroughStepConfig[] = [
  // 1. Home Page Overview
  {
    id: 'dashboard-home',
    badge: 'Step 1 of 20',
    title: 'Welcome to MiniLedger',
    targetId: 'dashboard-brand-header',
    screenTarget: 'dashboard',
    getDescription: () => {
      return "Welcome to MiniLedger! Here is your home dashboard where you can see your personal loan tracking at a glance.";
    }
  },

  // 2. Navigation Bar
  {
    id: 'bottom-navigation-bar',
    badge: 'Step 2 of 20',
    title: 'Floating Navigation Bar',
    targetId: 'bottom-nav-bar',
    screenTarget: 'dashboard',
    getDescription: () => {
      return "Use this floating bar to smoothly switch between Home, Insights, Calculator, and History tabs, or tap the central (+) button to quickly record a transaction.";
    }
  },

  // 3. The Companion Mascot (Milo)
  {
    id: 'dashboard-mascot',
    badge: 'Step 3 of 20',
    title: 'Meet Milo, Your Companion',
    targetId: 'dashboard-mascot',
    screenTarget: 'dashboard',
    getDescription: () => {
      return "Meet Milo, your interactive Ledger Companion! Milo observes your loans, alerts you on upcoming or overdue repayments, and shares smart financial advice to keep you on track.";
    }
  },

  // 4. Outstanding Balance
  {
    id: 'dashboard-outstanding',
    badge: 'Step 4 of 20',
    title: 'Outstanding Balance',
    targetId: 'dashboard-outstanding-card',
    screenTarget: 'dashboard',
    getDescription: ({ loans, summary, formatAmount }) => {
      if (loans.length === 0 || !summary) {
        return "Your primary balance card: once you record loans, this card displays your live Total Outstanding balance, Total Lent to friends, and Total Received back.";
      }
      return `Your live financial overview: ${formatAmount(summary.outstandingBalance)} currently outstanding, ${formatAmount(summary.totalLent)} total lent, and ${formatAmount(summary.totalRepaid)} recovered back across ${summary.pendingCount} active loans.`;
    }
  },

  // 5. Payment Alerts
  {
    id: 'dashboard-payment-alerts',
    badge: 'Step 5 of 20',
    title: 'Payment Alerts',
    targetId: 'dashboard-payment-alerts-panel',
    screenTarget: 'dashboard',
    getDescription: ({ loans, summary, formatAmount }) => {
      const overdueLoans = loans.filter((l) => l.isOverdue && l.status === 'pending');
      if (overdueLoans.length > 0) {
        return `Monitors due dates: you currently have ${overdueLoans.length} overdue loan${overdueLoans.length === 1 ? '' : 's'} (${formatAmount(summary?.overdueAmount || 0)} total). Alerts notify you when repayments are due soon or have passed deadline.`;
      }
      return "Monitors repayment deadlines: highlights overdue loans, loans due today or this week, and countdown timers so you never miss an agreed repayment date.";
    }
  },

  // 6. Recent Activity
  {
    id: 'dashboard-recent-activity',
    badge: 'Step 6 of 20',
    title: 'Recent Activity',
    targetId: 'dashboard-recent-activity-panel',
    screenTarget: 'dashboard',
    getDescription: () => {
      return "A live chronological activity stream of your latest loans and collected repayments, updating automatically with every transaction.";
    }
  },

  // 7. Insights - Month Selection
  {
    id: 'insights-month-selection',
    badge: 'Step 7 of 20',
    title: 'Insights: Month Selector',
    targetId: 'insights-month-chips',
    screenTarget: 'insights',
    getDescription: () => {
      return "Welcome to Monthly Insights! Use these horizontal month chips to inspect lending volume, collected payments, and recovery rates for any specific month.";
    }
  },

  // 8. Insights - Monthly Activity & Overall Balance
  {
    id: 'insights-activity-balances',
    badge: 'Step 8 of 20',
    title: 'Monthly Activity & Balances',
    targetId: 'insights-header-card',
    screenTarget: 'insights',
    getDescription: () => {
      return "Detailed monthly breakdown: newly lent principal, collected repayments, a visual lending vs. collected ratio meter, and overall live ledger balances.";
    }
  },

  // 9. Insights - Performance Graph
  {
    id: 'insights-performance-graph',
    badge: 'Step 9 of 20',
    title: 'Performance Graph',
    targetId: 'insights-performance-chart',
    screenTarget: 'insights',
    getDescription: () => {
      return "Multi-month collection performance chart: visually compares lent money (blue) vs collected repayments (green) to track your financial discipline.";
    }
  },

  // 10. Insights - Recovery Rate & Repayment Outlook
  {
    id: 'insights-recovery-rate',
    badge: 'Step 10 of 20',
    title: 'Recovery Rate & Outlook',
    targetId: 'insights-recovery-section',
    screenTarget: 'insights',
    getDescription: () => {
      return "Recovery analytics: tracks what percentage of lent money has been recovered, alongside a 7-day repayment outlook showing actionable upcoming returns.";
    }
  },

  // 11. Add Thingy (Central + Button)
  {
    id: 'nav-add-button-step',
    badge: 'Step 11 of 20',
    title: 'Quick Add Shortcut',
    targetId: 'nav-add-button',
    screenTarget: 'dashboard',
    getDescription: () => {
      return "The central (+) button in the floating navigation bar is your fastest shortcut to record a new loan or log a repayment from anywhere in the app.";
    }
  },

  // 12. New Loan Form
  {
    id: 'add-loan-form-step',
    badge: 'Step 12 of 20',
    title: 'Creating a New Loan',
    targetId: 'add-loan-form-container',
    screenTarget: 'addLoan',
    getDescription: () => {
      return "Record money lent: enter the friend's name, loan amount, due date (+7d, +15d, +30d presets), notes, and attach photo receipts. (Read-only: nothing is submitted automatically).";
    }
  },

  // 13. Repayment Thing (Full & Installment Repayment)
  {
    id: 'loan-repayments-step',
    badge: 'Step 13 of 20',
    title: 'Full & Installment Repayments',
    targetId: 'loan-details-card',
    screenTarget: 'loanDetails',
    getDescription: ({ loans, formatAmount }) => {
      if (loans.length > 0) {
        const first = loans[0];
        const remaining = first.remainingAmount ?? (first.amount - (first.paidAmount || 0));
        return `Repayment tracking for ${first.friendName}'s loan (${formatAmount(remaining)} remaining): supports both full one-tap settlement and partial installment payments with date-stamped payment logs.`;
      }
      return "Repayment tracking: MiniLedger supports partial installment payments as friends pay you back bit by bit, automatically updating remaining balances until full settlement.";
    }
  },

  // 14. Calculator, Shortcuts & Features
  {
    id: 'calculator-features-step',
    badge: 'Step 14 of 20',
    title: 'Calculator & Shortcuts',
    targetId: 'calculator-main-container',
    screenTarget: 'calculator',
    getDescription: () => {
      return "Smart ledger calculator: split dinner bills with quick chips (÷2, ÷3, ÷4 friends, +tip), and tap the transfer buttons below to create a loan or record repayment instantly.";
    }
  },

  // 15. History - Search Bar & Filters
  {
    id: 'history-search-and-filters-step',
    badge: 'Step 15 of 20',
    title: 'History: Search & Filters',
    targetId: 'history-search-bar',
    screenTarget: 'history',
    getDescription: () => {
      return "Transaction History: Use the search bar to find loans by friend or note, and filter between All, Pending, Overdue, and Repaid loans.";
    }
  },

  // 16. History - Loan Details & People
  {
    id: 'history-people-and-loans-step',
    badge: 'Step 16 of 20',
    title: 'Loan Details & People Directory',
    targetId: 'history-people-button',
    screenTarget: 'history',
    getDescription: () => {
      return "Tap any loan card to open its detailed repayment history, or tap the People button in the top right to view cumulative lending totals grouped by friend.";
    }
  },

  // 17. Settings - Personal Details
  {
    id: 'settings-personal-details-step',
    badge: 'Step 17 of 20',
    title: 'Profile & Personal Details',
    targetId: 'settings-profile-card',
    screenTarget: 'settings',
    getDescription: () => {
      return "Profile & Settings: Manage your display name, registered phone number, email address, and profile photo avatar.";
    }
  },

  // 18. Settings - App Appearance
  {
    id: 'settings-appearance-step',
    badge: 'Step 18 of 20',
    title: 'App Appearance & Themes',
    targetId: 'settings-appearance-section',
    screenTarget: 'settings',
    getDescription: () => {
      return "Choose your preferred theme: System Default, Light Mode (Silver-White & Sapphire), or Dark Mode (Midnight Navy & Sapphire).";
    }
  },

  // 19. Settings - Currency
  {
    id: 'settings-currency-step',
    badge: 'Step 19 of 20',
    title: 'Currency Standard',
    targetId: 'settings-currency-item',
    screenTarget: 'settings',
    getDescription: () => {
      return "Customize your display currency standard (₹ INR, $ USD, € EUR, £ GBP, etc.). MiniLedger formats all totals with your chosen currency.";
    }
  },

  // 20. Settings - Replay Walkthrough & End
  {
    id: 'settings-replay-step',
    badge: 'Step 20 of 20',
    title: 'Replay Walkthrough',
    targetId: 'settings-replay-item',
    screenTarget: 'settings',
    getDescription: () => {
      return "You can tap 'Replay App Walkthrough' anytime right here in Settings to refresh your memory! Tap 'Finish Tour' to start using MiniLedger.";
    }
  }
];

const ONBOARDING_STATUS_KEY = 'miniledger_walkthrough_status_v1';

interface WalkthroughContextType {
  isActive: boolean;
  currentStep: number;
  totalSteps: number;
  currentStepConfig: WalkthroughStepConfig;
  showWelcomeModal: boolean;
  hasLoadedInitialState: boolean;
  registeredTargets: Record<string, TargetLayout>;
  loans: Loan[];
  summary: FinancialSummary | null;
  startWalkthrough: () => void;
  nextStep: () => void;
  prevStep: () => void;
  skipWalkthrough: () => Promise<void>;
  finishWalkthrough: () => Promise<void>;
  replayWalkthrough: () => void;
  registerTarget: (id: string, layout: TargetLayout) => void;
  unregisterTarget: (id: string) => void;
  setAppData: (loans: Loan[], summary: FinancialSummary | null) => void;
  notifyDashboardLoaded: () => void;
  setTabSwitchHandler: (handler: (tab: 'dashboard' | 'insights' | 'calculator' | 'history') => void) => void;
  setProfileModalController: (controller: (open: boolean) => void) => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
}

const WalkthroughContext = createContext<WalkthroughContextType | undefined>(undefined);

export const WalkthroughProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isActive, setIsActive] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(false);
  const [hasLoadedInitialState, setHasLoadedInitialState] = useState<boolean>(false);
  const [registeredTargets, setRegisteredTargets] = useState<Record<string, TargetLayout>>({});
  const [loans, setLoans] = useState<Loan[]>([]);
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);

  const tabSwitchHandlerRef = useRef<((tab: 'dashboard' | 'insights' | 'calculator' | 'history') => void) | null>(null);
  const profileModalControllerRef = useRef<((open: boolean) => void) | null>(null);

  // Load onboarding completion status from storage on startup
  useEffect(() => {
    async function checkStatus() {
      try {
        let status: string | null = null;
        if (Platform.OS === 'web') {
          if (typeof localStorage !== 'undefined') {
            status = localStorage.getItem(ONBOARDING_STATUS_KEY);
          }
        } else {
          status = await SecureStore.getItemAsync(ONBOARDING_STATUS_KEY);
        }

        if (!status) {
          // User has not completed or skipped onboarding yet
          setShowWelcomeModal(true);
        }
      } catch (err) {
        console.warn('[Walkthrough] Could not read onboarding status:', err);
      } finally {
        setHasLoadedInitialState(true);
      }
    }

    checkStatus();
  }, []);

  const setTabSwitchHandler = useCallback((handler: (tab: 'dashboard' | 'insights' | 'calculator' | 'history') => void) => {
    tabSwitchHandlerRef.current = handler;
  }, []);

  const setProfileModalController = useCallback((controller: (open: boolean) => void) => {
    profileModalControllerRef.current = controller;
  }, []);

  const registerTarget = useCallback((id: string, layout: TargetLayout) => {
    setRegisteredTargets((prev) => {
      if (
        prev[id] &&
        Math.abs(prev[id].x - layout.x) < 2 &&
        Math.abs(prev[id].y - layout.y) < 2 &&
        Math.abs(prev[id].width - layout.width) < 2 &&
        Math.abs(prev[id].height - layout.height) < 2
      ) {
        return prev;
      }
      return { ...prev, [id]: layout };
    });
  }, []);

  const unregisterTarget = useCallback((id: string) => {
    setRegisteredTargets((prev) => {
      if (!prev[id]) return prev;
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  }, []);

  const setAppData = useCallback((incomingLoans: Loan[], incomingSummary: FinancialSummary | null) => {
    setLoans(incomingLoans);
    setSummary(incomingSummary);
  }, []);

  const notifyDashboardLoaded = useCallback(() => {
    // Ready
  }, []);

  // Helper to handle screen transitions per step
  const transitionToStep = useCallback((stepIdx: number) => {
    const stepConfig = WALKTHROUGH_STEPS[stepIdx];
    if (!stepConfig) return;

    if (navigationRef.isReady()) {
      switch (stepConfig.screenTarget) {
        case 'dashboard':
          setIsProfileModalOpen(false);
          if (tabSwitchHandlerRef.current) {
            tabSwitchHandlerRef.current('dashboard');
          }
          navigationRef.navigate('Main', { initialTab: 'dashboard' });
          break;

        case 'insights':
          setIsProfileModalOpen(false);
          if (tabSwitchHandlerRef.current) {
            tabSwitchHandlerRef.current('insights');
          }
          navigationRef.navigate('Main', { initialTab: 'insights' });
          break;

        case 'calculator':
          setIsProfileModalOpen(false);
          if (tabSwitchHandlerRef.current) {
            tabSwitchHandlerRef.current('calculator');
          }
          navigationRef.navigate('Main', { initialTab: 'calculator' });
          break;

        case 'history':
          setIsProfileModalOpen(false);
          if (tabSwitchHandlerRef.current) {
            tabSwitchHandlerRef.current('history');
          }
          navigationRef.navigate('Main', { initialTab: 'history' });
          break;

        case 'addLoan':
          setIsProfileModalOpen(false);
          navigationRef.navigate('AddLoan', undefined);
          break;

        case 'loanDetails':
          setIsProfileModalOpen(false);
          if (loans.length > 0) {
            navigationRef.navigate('LoanDetails', { loanId: loans[0].id });
          } else {
            if (tabSwitchHandlerRef.current) {
              tabSwitchHandlerRef.current('dashboard');
            }
            navigationRef.navigate('Main', { initialTab: 'dashboard' });
          }
          break;

        case 'settings':
          if (tabSwitchHandlerRef.current) {
            tabSwitchHandlerRef.current('dashboard');
          }
          navigationRef.navigate('Main', { initialTab: 'dashboard' });
          setIsProfileModalOpen(true);
          break;

        default:
          break;
      }
    }
  }, [loans]);

  const startWalkthrough = useCallback(() => {
    setShowWelcomeModal(false);
    setCurrentStep(0);
    setIsActive(true);
    transitionToStep(0);
  }, [transitionToStep]);

  const markStatusInStorage = async (status: 'completed' | 'skipped') => {
    try {
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(ONBOARDING_STATUS_KEY, status);
        }
      } else {
        await SecureStore.setItemAsync(ONBOARDING_STATUS_KEY, status);
      }
    } catch (err) {
      console.warn('[Walkthrough] Failed to store status:', err);
    }
  };

  const finishWalkthrough = useCallback(async () => {
    setIsActive(false);
    setIsProfileModalOpen(false);
    if (navigationRef.isReady()) {
      if (tabSwitchHandlerRef.current) {
        tabSwitchHandlerRef.current('dashboard');
      }
      navigationRef.navigate('Main', { initialTab: 'dashboard' });
    }
    await markStatusInStorage('completed');
  }, []);

  const skipWalkthrough = useCallback(async () => {
    setIsActive(false);
    setShowWelcomeModal(false);
    setIsProfileModalOpen(false);
    if (navigationRef.isReady()) {
      if (tabSwitchHandlerRef.current) {
        tabSwitchHandlerRef.current('dashboard');
      }
      navigationRef.navigate('Main', { initialTab: 'dashboard' });
    }
    await markStatusInStorage('skipped');
  }, []);

  const nextStep = useCallback(() => {
    if (currentStep < WALKTHROUGH_STEPS.length - 1) {
      const nextIdx = currentStep + 1;
      setCurrentStep(nextIdx);
      transitionToStep(nextIdx);
    } else {
      finishWalkthrough();
    }
  }, [currentStep, transitionToStep, finishWalkthrough]);

  const prevStep = useCallback(() => {
    if (currentStep > 0) {
      const prevIdx = currentStep - 1;
      setCurrentStep(prevIdx);
      transitionToStep(prevIdx);
    }
  }, [currentStep, transitionToStep]);

  const replayWalkthrough = useCallback(() => {
    setIsProfileModalOpen(false);
    setCurrentStep(0);
    setIsActive(true);
    transitionToStep(0);
  }, [transitionToStep]);

  const currentStepConfig = WALKTHROUGH_STEPS[currentStep] || WALKTHROUGH_STEPS[0];

  return (
    <WalkthroughContext.Provider
      value={{
        isActive,
        currentStep,
        totalSteps: WALKTHROUGH_STEPS.length,
        currentStepConfig,
        showWelcomeModal,
        hasLoadedInitialState,
        registeredTargets,
        loans,
        summary,
        startWalkthrough,
        nextStep,
        prevStep,
        skipWalkthrough,
        finishWalkthrough,
        replayWalkthrough,
        registerTarget,
        unregisterTarget,
        setAppData,
        notifyDashboardLoaded,
        setTabSwitchHandler,
        setProfileModalController,
        isProfileModalOpen,
        setIsProfileModalOpen
      }}
    >
      {children}
    </WalkthroughContext.Provider>
  );
};

export const useWalkthrough = (): WalkthroughContextType => {
  const context = useContext(WalkthroughContext);
  if (!context) {
    throw new Error('useWalkthrough must be used within a WalkthroughProvider');
  }
  return context;
};
