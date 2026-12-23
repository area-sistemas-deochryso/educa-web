// #region Resource stats
export interface ResourceStatsSnapshotDto {
	timestamp: string;
	cpuPercent: number;
	dataIoPercent: number;
	logWritePercent: number;
	memoryUsagePercent: number;
}
// #endregion

// #region Top queries
export interface TopQueryDto {
	sqlText: string;
	executionCount: number;
	avgCpuMs: number;
	totalReads: number;
	lastExecutionTime: string;
}
// #endregion

// #region Active blocking
export interface ActiveBlockingSessionDto {
	sessionId: number;
	blockingSessionId: number | null;
	waitType: string;
	waitTimeMs: number;
	sqlText: string;
}
// #endregion

// #region Storage
export interface DatabaseFileStatsDto {
	fileName: string;
	fileType: string;
	totalMb: number;
	usedMb: number;
	freeMb: number;
	fillPercent: number;
	/** Sin tope de tamaño real (max_size ilimitado o el máximo teórico de 2 TB del log). */
	unlimited?: boolean;
	/** Crece automáticamente: estar casi lleno respecto a lo asignado es normal. */
	autoGrow?: boolean;
}
// #endregion

// #region Table sizes
export interface TableSizeDto {
	tableName: string;
	rowCount: number;
	usedMb: number;
	reservedMb: number;
	dataMb?: number;
	indexMb?: number;
}
// #endregion

// #region Missing indexes
export interface MissingIndexDto {
	tableName: string;
	equalityColumns: string;
	inequalityColumns: string;
	includedColumns: string;
	estimatedImpact: number;
}
// #endregion

// #region Index fragmentation
export type IndexFragmentationRecommendation = 'NONE' | 'REORGANIZE' | 'REBUILD';

export interface IndexFragmentationDto {
	tableName: string;
	indexName: string;
	indexType: string;
	pageCount: number;
	percentUsed: number;
	percentEmpty: number;
	fragmentationPercent: number;
	/** NONE (< 5 %), REORGANIZE (5-30 %) o REBUILD (> 30 %). */
	recommendation?: IndexFragmentationRecommendation;
}
// #endregion

// #region Unused indexes
export interface UnusedIndexDto {
	tableName: string;
	indexName: string;
	totalWrites: number;
	totalReads: number;
	/** Índice único: protege una regla de unicidad, no se borra por "no leerse". */
	enforcesUniqueness?: boolean;
	sizeMb?: number;
}
// #endregion

// #region Identity values
export interface IdentityValueDto {
	tableName: string;
	columnName: string;
	currentValue: number;
	maxValue: number;
	percentConsumed: number;
	/** Máximo exacto como texto: un bigint no cabe en un number de JS sin perder dígitos. */
	maxValueText?: string;
}
// #endregion
