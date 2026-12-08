package com.hospitaliq.patientservice.util;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Shared statistical aggregation helpers used by {@code PatientService} and {@code HealthStatsService}.
 */
public final class PatientStatsAggregator {

    private PatientStatsAggregator() {
    }

    public static double roundAverageAge(Double avgAgeRaw) {
        return avgAgeRaw != null ? Math.round(avgAgeRaw * 10.0) / 10.0 : 0.0;
    }

    public static Map<String, Long> toBloodGroupDistribution(List<Object[]> bloodGroupRows) {
        Map<String, Long> distribution = new LinkedHashMap<>();
        for (Object[] row : bloodGroupRows) {
            String group = row[0] != null ? row[0].toString() : "Unknown";
            long count = ((Number) row[1]).longValue();
            distribution.put(group, count);
        }
        return distribution;
    }
}
