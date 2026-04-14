import React from 'react';
import { useAppSelector } from '../store/hooks';
import { LenderTabNavigator } from '../lender/navigation/LenderTabNavigator';
import { BorrowerTabNavigator } from '../borrower/navigation/BorrowerTabNavigator';

/** Routes signed-in users to the correct bottom-tab + stack tree by role. */
export function MainRoleNavigator() {
  const persona = useAppSelector(s => s.auth.persona);
  return persona === 'Lender' ? <LenderTabNavigator /> : <BorrowerTabNavigator />;
}
