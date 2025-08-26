public with sharing class FeedbackConfig {
   @AuraEnabled(cacheable=true)
    public static Feedback_Config__mdt getRatingConfig() {
        return [ SELECT 
                Rating_Scale__c, 
                Rating_Display__c, 
                IconSet__c, 
                Color__c
                FROM Feedback_Config__mdt
                LIMIT 1];
    }

    @AuraEnabled(cacheable=true)
public static List<Feedback_Config__mdt> getAllRatingConfigs() {
    return [SELECT Rating_Scale__c, Rating_Display__c, IconSet__c, Color__c FROM Feedback_Config__mdt];
}
}