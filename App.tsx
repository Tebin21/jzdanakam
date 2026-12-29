import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  BarChart3,
  BellRing,
  HandCoins,
  Home,
  Plus,
  Settings,
  Sparkles,
} from 'lucide-react-native';
import { AppProvider, useApp } from './src/context/AppContext';
import { GlassTabBar, LiquidBackground, TabItem } from './src/components/LiquidGlass';
import { TransactionModal } from './src/components/TransactionModal';
import { TransactionDetailModal } from './src/components/TransactionDetailModal';
import { UpgradeLimitModal } from './src/components/UpgradeLimitModal';
import { AppUpdateModal } from './src/components/AppUpdateModal';
import { AlarmRingingModal } from './src/components/AlarmRingingModal';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { AuthScreen } from './src/screens/AuthScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { RemindersPlansScreen } from './src/screens/RemindersPlansScreen';
import { DebtsScreen } from './src/screens/DebtsScreen';
import { ReportsScreen } from './src/screens/ReportsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { AiChatScreen } from './src/screens/AiChatScreen';
import { Transaction, TransactionType, WalletId } from './src/types';

const MainAppShell: React.FC = () => {
  const { ready, theme, themeMode, hasSeenOnboarding, user, language, t, checkCanAddRecord } = useApp();
  const [activeTab, setActiveTab] = useState('home');
  const [reportsSubTab, setReportsSubTab] = useState<'charts' | 'history'>('charts');
  const [addOpen, setAddOpen] = useState(false);
  const [addType, setAddType] = useState<TransactionType>('expense');
  const [addWallet, setAddWallet] = useState<WalletId>('cash');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [selectedTxReadOnly, setSelectedTxReadOnly] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  if (!ready) {
    return (
      <LiquidBackground>
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </LiquidBackground>
    );
  }

  if (!hasSeenOnboarding) {
    return (
      <>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <OnboardingScreen />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <AuthScreen />
      </>
    );
  }

  const openAddModal = async (type: TransactionType = 'expense', wallet: WalletId = 'cash') => {
    const allowed = await checkCanAddRecord();
    if (!allowed) return;
    setAddType(type);
    setAddWallet(wallet);
    setAddOpen(true);
  };

  const tabs: TabItem[] = [
    {
      key: 'home',
      label: t('tabHome'),
      icon: (color) => <Home size={20} color={color} />,
    },
    {
      key: 'history',
      label: t('tabHistory'),
      icon: (color) => <BellRing size={20} color={color} />,
    },
    {
      key: 'debts',
      label: t('tabDebts'),
      icon: (color) => <HandCoins size={20} color={color} />,
    },
    {
      key: 'wallets',
      label: t('tabWallets'),
      icon: (color) => <BarChart3 size={20} color={color} />,
    },
    {
      key: 'ai',
      label: language === 'ar' ? 'الذكاء' : language === 'en' ? 'AI' : 'زیرەکی',
      icon: (color) => <Sparkles size={20} color={color} />,
    },
    {
      key: 'settings',
      label: t('tabSettings'),
      icon: (color) => <Settings size={20} color={color} />,
    },
  ];

  return (
    <LiquidBackground>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        {activeTab === 'home' && (
          <DashboardScreen
            onOpenAdd={openAddModal}
            onSelectTx={(tx) => {
              setSelectedTxReadOnly(true);
              setSelectedTx(tx);
            }}
            onGoToTab={(tab) => {
              if (tab === 'history') {
                setReportsSubTab('history');
                setActiveTab('wallets');
              } else {
                setReportsSubTab('charts');
                setActiveTab(tab);
              }
            }}
          />
        )}
        {activeTab === 'history' && <RemindersPlansScreen />}
        {activeTab === 'debts' && (
          <DebtsScreen
            onSelectTx={(tx) => {
              setSelectedTxReadOnly(false);
              setSelectedTx(tx);
            }}
            onOpenAdd={(tp) => openAddModal(tp)}
          />
        )}
        {activeTab === 'wallets' && (
          <ReportsScreen
            onSelectTx={(tx) => {
              setSelectedTxReadOnly(false);
              setSelectedTx(tx);
            }}
            initialSubTab={reportsSubTab}
          />
        )}
        {activeTab === 'settings' && <SettingsScreen />}
      </SafeAreaView>

      <GlassTabBar
        tabs={tabs}
        activeTab={aiOpen ? 'ai' : activeTab}
        onSelect={(key) => {
          if (key === 'ai') {
            setAiOpen(true);
          } else {
            setActiveTab(key);
          }
        }}
        onPressAdd={() => openAddModal('expense', 'cash')}
        addIcon={<Plus size={26} color="#FFFFFF" strokeWidth={2.4} />}
      />

      <TransactionModal
        visible={addOpen}
        initialType={addType}
        initialWallet={addWallet}
        editTransaction={editingTx}
        onClose={() => {
          setAddOpen(false);
          setEditingTx(null);
        }}
      />

      <TransactionDetailModal
        transaction={selectedTx}
        readOnly={selectedTxReadOnly}
        onClose={() => {
          setSelectedTx(null);
          setSelectedTxReadOnly(false);
        }}
        onEdit={(tx) => {
          setSelectedTx(null);
          setSelectedTxReadOnly(false);
          setTimeout(() => {
            setEditingTx(tx);
            setAddOpen(true);
          }, 300);
        }}
      />

      <UpgradeLimitModal />

      <AlarmRingingModal />

      <AiChatScreen visible={aiOpen} onClose={() => setAiOpen(false)} />
    </LiquidBackground>
  );
};

export default function App() {
  const [fontsLoaded] = useFonts({
    'Bahij-Regular': require('./assets/fonts/Bahij-Regular.ttf'),
    'Bahij-Bold': require('./assets/fonts/Bahij-Bold.ttf'),
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AppProvider>
        <MainAppShell />
        <AppUpdateModal />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
  },
});
