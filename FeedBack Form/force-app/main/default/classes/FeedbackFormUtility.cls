public with sharing class FeedbackFormUtility {
    public static void activateMonthlyForms() {
        Date today = Date.today();
        System.debug('📅 Today: ' + today);

        // Step 1: Get forms scheduled for activation today
        List<Feedback_Form__c> formsToActivate = [
            SELECT Id, Department__c, Title__c
            FROM Feedback_Form__c
            WHERE First_Day_Of_The_Applicable_Month__c = :today
        ];
        System.debug('✅ Forms to activate today: ' + formsToActivate.size());
        for (Feedback_Form__c f : formsToActivate) {
            System.debug('🔹 To Activate: ' + f.Title__c + ' (' + f.Department__c + ')');
        }

        // Step 2: Identify affected departments
        Set<String> departmentsToUpdate = new Set<String>();
        for (Feedback_Form__c form : formsToActivate) {
            departmentsToUpdate.add(form.Department__c);
        }
        System.debug('🧩 Departments to update: ' + departmentsToUpdate);

        if (departmentsToUpdate.isEmpty()) {
            System.debug('🚫 No departments have forms scheduled for activation today.');
            return;
        }

        // Step 3: Fetch all forms in these departments
        List<Feedback_Form__c> allForms = [
            SELECT Id, Department__c, Active_Flag__c, First_Day_Of_The_Applicable_Month__c, Title__c
            FROM Feedback_Form__c
            WHERE Department__c IN :departmentsToUpdate
        ];
        System.debug('🗂 All forms in affected departments: ' + allForms.size());

        // Step 4: Activate matching, deactivate others
        for (Feedback_Form__c form : allForms) {
            Boolean shouldActivate = form.First_Day_Of_The_Applicable_Month__c == today;
            form.Active_Flag__c = shouldActivate;
            System.debug((shouldActivate ? '✅ Activating' : '❌ Deactivating') + ' → ' + form.Title__c);
        }

        update allForms;
        System.debug('💾 Update complete. Forms updated: ' + allForms.size());
    }
}