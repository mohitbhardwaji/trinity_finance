import type { NavigatorScreenParams } from '@react-navigation/native';
import type { GetPaymentsRow } from '../../auth/api';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';

export type BorrowerHomeStackParamList = {
  BorrowerDashboard: undefined;
};

export type BorrowerAgreementsStackParamList = AgreementFlowParamList;

export type BorrowerPayStackParamList = {
  PayHome: undefined;
  PayInstallment: {
    lenderId: string;
    lenderName: string;
    payment: GetPaymentsRow;
  };
  PaySuccess: {
    amountLabel: string;
  };
};

export type BorrowerRemindersStackParamList = {
  BorrowerRemindersHome: undefined;
};

export type BorrowerProfileStackParamList = {
  BorrowerProfileHome: undefined;
};

export type BorrowerTabParamList = {
  BorrowerHome: NavigatorScreenParams<BorrowerHomeStackParamList>;
  BorrowerAgreements: NavigatorScreenParams<BorrowerAgreementsStackParamList>;
  BorrowerPay: NavigatorScreenParams<BorrowerPayStackParamList>;
  BorrowerReminders: NavigatorScreenParams<BorrowerRemindersStackParamList>;
  BorrowerProfile: NavigatorScreenParams<BorrowerProfileStackParamList>;
};
