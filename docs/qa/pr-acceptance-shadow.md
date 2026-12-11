# PR 來源 shadow 收據

對 main 的 pull request 事件啟動資訊性檢查。Shadow PR source receipt 只記錄 GitHub 事件、目前 main 與 PR refs、測試 merge 的 parents/tree、run/attempt 和判定。owner 與 Dependabot 以 GitHub 不可變數字 ID 和帳戶類型識別，PR 作者與事件發起者都須符合；fork、未知身分與過時 refs 得到拒絕收據。下載後若要判讀，須以當下獨立取得的 event、refs 與 run/attempt 呼叫 verifyReceipt；24 小時後失效。

檢查成功代表完成分類及上傳。候選 tree 可以修改本次 workflow，產物不能授權雲端資源、合併或正式發布。所有收據的 hosted acceptance 均為 not_run，停用 job 的 skipped 不能換成驗收成功。正式閘門須另由受保護的控制版本讀取最新 PR、查核後續提交及自動化身分，執行所有必要步驟並核對實際合併 tree。

工作流程只宣告 contents: read，checkout 不保留憑證，不使用 environment、自訂 secret 或雲端管理 API。KY 另行核准費用、每 PR 隔離、配發／候選／回收三個 job 的權限和回收測試後才可提案開啟 hosted 階段。現行必要檢查照常。
