    /**
     * Pinecone 설정 및 클라이언트
     */

    import { Pinecone } from '@pinecone-database/pinecone';
    import { config } from './env.js';

    let pineconeClient: Pinecone | null = null;

    /**
     * Pinecone 클라이언트 초기화
     */
    export async function initPinecone(): Promise<Pinecone> {
    if (!config.pinecone.apiKey) {
        throw new Error('PINECONE_API_KEY가 설정되지 않았습니다.');
    }

    if (pineconeClient) {
        return pineconeClient;
    }

    pineconeClient = new Pinecone({
        apiKey: config.pinecone.apiKey,
    });

    console.log('✅ Pinecone 클라이언트 초기화 완료');
    return pineconeClient;
    }

    /**
     * Pinecone Index 가져오기
     * 
     * Pinecone SDK v3: index 객체 직접 반환
     */
    export async function getPineconeIndex() {
    const client = await initPinecone();
    const index = client.index(config.pinecone.indexName);
    
    // ✅ v3: index 객체 직접 반환
    return index;
    }

    /**
     * Pinecone Index 존재 여부 확인
     */
    export async function checkIndexExists(): Promise<boolean> {
    try {
        const client = await initPinecone();
        const indexList = await client.listIndexes();
        const indexNames = indexList.indexes?.map(idx => idx.name) || [];
        return indexNames.includes(config.pinecone.indexName);
    } catch (error) {
        console.error('Index 확인 오류:', error);
        return false;
    }
    }

    /**
     * Pinecone Index 준비 상태 확인
     */
    export async function waitForIndexReady(maxWaitMinutes: number = 5): Promise<boolean> {
    const client = await initPinecone();
    const index = client.index(config.pinecone.indexName);
    
    const maxIterations = maxWaitMinutes * 6; // 10초마다 체크
    let ready = false;
    
    for (let i = 0; i < maxIterations; i++) {
        try {
        // describeIndexStats로 Index 상태 확인
        const stats = await index.describeIndexStats();
        // stats가 반환되면 Index가 준비된 것
        ready = true;
        console.log(`✅ Index 준비 완료!`);
        break;
        } catch (error: any) {
        // Index가 아직 준비되지 않았거나 다른 오류
        if (i % 6 === 0) {
            console.log(`  대기 중... (${Math.floor(i / 6) + 1}/${maxWaitMinutes}분)`);
        }
        await new Promise(resolve => setTimeout(resolve, 10000)); // 10초 대기
        }
    }
    
    return ready;
    }

    /**
     * Pinecone Index 생성 (없는 경우)
     * dimension: text-embedding-3-small은 1536차원
     */
    export async function createIndexIfNotExists(dimension: number = 1536): Promise<void> {
    const exists = await checkIndexExists();
    
    if (exists) {
        console.log(`✅ Index '${config.pinecone.indexName}' 이미 존재합니다.`);
        return;
    }

    try {
        const client = await initPinecone();
        await client.createIndex({
        name: config.pinecone.indexName,
        dimension,
        metric: 'cosine',
        spec: {
            serverless: {
            cloud: 'aws',
            region: config.pinecone.environment,
            },
        },
        });
        console.log(`✅ Index '${config.pinecone.indexName}' 생성 완료!`);
        console.log('⏳ Index가 준비될 때까지 몇 분 소요될 수 있습니다...');
    } catch (error: any) {
        console.error('Index 생성 오류:', error);
        throw error;
    }
    }